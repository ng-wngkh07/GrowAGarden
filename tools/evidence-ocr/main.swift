import Foundation
import Vision
import PDFKit
import ImageIO
import CoreGraphics

struct OcrResult: Codable {
    let ok: Bool
    let kind: String
    let method: String
    let charCount: Int
    let wordCount: Int
    let avgConfidence: Double
    let inkRatio: Double
    let isBlank: Bool
    let borderline: Bool
    let previewText: String
    let reason: String?
}

func emit(_ result: OcrResult) -> Never {
    let encoder = JSONEncoder()
    if let data = try? encoder.encode(result), let json = String(data: data, encoding: .utf8) {
        print(json)
    } else {
        print("{\"ok\":false,\"kind\":\"unknown\",\"method\":\"apple-vision\",\"charCount\":0,\"wordCount\":0,\"avgConfidence\":0,\"inkRatio\":0,\"isBlank\":true,\"borderline\":false,\"previewText\":\"\",\"reason\":\"JSON encoding failed\"}")
    }
    exit(0)
}

func countMeaningfulChars(_ text: String) -> Int {
    let allowed = CharacterSet.letters.union(.decimalDigits)
    var count = 0
    for scalar in text.unicodeScalars {
        if allowed.contains(scalar) {
            count += 1
        }
    }
    return count
}

func countWords(_ text: String) -> Int {
    return text.split { $0.isWhitespace || $0.isNewline }.count
}

func analyzeBlankAndInk(cgImage: CGImage) -> (isBlank: Bool, inkRatio: Double, stdDev: Double) {
    let maxDim = 256
    let width = max(1, min(maxDim, cgImage.width))
    let height = max(1, min(maxDim, cgImage.height))
    let colorSpace = CGColorSpaceCreateDeviceGray()
    var pixels = [UInt8](repeating: 255, count: width * height)

    guard let ctx = CGContext(
        data: &pixels,
        width: width,
        height: height,
        bitsPerComponent: 8,
        bytesPerRow: width,
        space: colorSpace,
        bitmapInfo: CGImageAlphaInfo.none.rawValue
    ) else {
        return (false, 0.0, 20.0)
    }

    ctx.interpolationQuality = .medium
    ctx.draw(cgImage, in: CGRect(x: 0, y: 0, width: width, height: height))

    let total = Double(pixels.count)
    if total == 0 {
        return (true, 0.0, 0.0)
    }

    var sum = 0.0
    var darkCount = 0.0
    for p in pixels {
        let v = Double(p)
        sum += v
        if v < 190.0 {
            darkCount += 1.0
        }
    }
    let mean = sum / total
    var varianceSum = 0.0
    for p in pixels {
        let diff = Double(p) - mean
        varianceSum += diff * diff
    }
    let stdDev = sqrt(varianceSum / total)
    let inkRatio = darkCount / total
    let isBlank = stdDev < 6.0 && inkRatio < 0.002

    return (isBlank, inkRatio, stdDev)
}

func recognizeText(in cgImage: CGImage) -> (text: String, avgConfidence: Double) {
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.recognitionLanguages = ["vi-VT", "en-US"]
    request.usesLanguageCorrection = true

    let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
    do {
        try handler.perform([request])
    } catch {
        return ("", 0.0)
    }

    guard let observations = request.results, !observations.isEmpty else {
        return ("", 0.0)
    }

    var lines: [String] = []
    var confSum = 0.0
    var confCount = 0
    for obs in observations {
        if let top = obs.topCandidates(1).first {
            let trimmed = top.string.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmed.isEmpty {
                lines.append(trimmed)
                confSum += Double(top.confidence)
                confCount += 1
            }
        }
    }

    let fullText = lines.joined(separator: " ")
    let avgConf = confCount > 0 ? confSum / Double(confCount) : 0.0
    return (fullText, avgConf)
}

func renderPDFPage(_ page: PDFPage, scale: CGFloat = 2.0) -> CGImage? {
    let rect = page.bounds(for: .mediaBox)
    let width = max(1, Int(rect.width * scale))
    let height = max(1, Int(rect.height * scale))
    let colorSpace = CGColorSpaceCreateDeviceRGB()

    guard let ctx = CGContext(
        data: nil,
        width: width,
        height: height,
        bitsPerComponent: 8,
        bytesPerRow: 0,
        space: colorSpace,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ) else {
        return nil
    }

    ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
    ctx.fill(CGRect(x: 0, y: 0, width: width, height: height))
    ctx.scaleBy(x: scale, y: scale)
    ctx.translateBy(x: -rect.origin.x, y: -rect.origin.y)
    page.draw(with: .mediaBox, to: ctx)

    return ctx.makeImage()
}

func handlePDF(url: URL) {
    guard let doc = PDFDocument(url: url), doc.pageCount > 0 else {
        emit(OcrResult(
            ok: false,
            kind: "pdf",
            method: "pdf-text-layer",
            charCount: 0,
            wordCount: 0,
            avgConfidence: 0,
            inkRatio: 0,
            isBlank: true,
            borderline: false,
            previewText: "",
            reason: "Không thể mở file PDF hoặc PDF không có trang nào."
        ))
    }

    let textScanPages = min(doc.pageCount, 5)
    var embeddedTexts: [String] = []
    for i in 0..<textScanPages {
        if let pageText = doc.page(at: i)?.string {
            let trimmed = pageText.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmed.isEmpty {
                embeddedTexts.append(trimmed)
            }
        }
    }

    let joinedEmbedded = embeddedTexts.joined(separator: " ")
    let embeddedChars = countMeaningfulChars(joinedEmbedded)
    if embeddedChars >= 15 {
        let preview = String(joinedEmbedded.prefix(240))
        emit(OcrResult(
            ok: true,
            kind: "pdf",
            method: "pdf-text-layer",
            charCount: embeddedChars,
            wordCount: countWords(joinedEmbedded),
            avgConfidence: 1.0,
            inkRatio: 0.0,
            isBlank: false,
            borderline: false,
            previewText: preview,
            reason: nil
        ))
    }

    let ocrPages = min(doc.pageCount, 3)
    var ocrTexts: [String] = []
    var confSum = 0.0
    var confCount = 0
    var maxInk = 0.0
    var allBlank = true

    for i in 0..<ocrPages {
        guard let page = doc.page(at: i), let cgImage = renderPDFPage(page) else {
            continue
        }
        let metrics = analyzeBlankAndInk(cgImage: cgImage)
        if !metrics.isBlank {
            allBlank = false
        }
        maxInk = max(maxInk, metrics.inkRatio)

        let recognized = recognizeText(in: cgImage)
        if !recognized.text.isEmpty {
            ocrTexts.append(recognized.text)
            confSum += recognized.avgConfidence
            confCount += 1
        }
    }

    let combined = ocrTexts.joined(separator: " ")
    let charCount = countMeaningfulChars(combined)
    let wordCount = countWords(combined)
    let avgConf = confCount > 0 ? confSum / Double(confCount) : 0.0
    let ok = !allBlank && charCount >= 12 && avgConf >= 0.25
    let borderline = !ok && !allBlank && ((charCount >= 4 && charCount < 12) || (charCount >= 12 && avgConf < 0.25) || (charCount < 12 && maxInk >= 0.015))
    let reason: String? = ok ? nil : (allBlank ? "Trang PDF trống, không phát hiện nội dung chữ viết." : "Không nhận diện đủ chữ viết rõ ràng trong bản PDF scan.")

    emit(OcrResult(
        ok: ok,
        kind: "pdf",
        method: "apple-vision",
        charCount: charCount,
        wordCount: wordCount,
        avgConfidence: avgConf,
        inkRatio: maxInk,
        isBlank: allBlank,
        borderline: borderline,
        previewText: String(combined.prefix(240)),
        reason: reason
    ))
}

func handleImage(url: URL) {
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
          let cgImage = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
        emit(OcrResult(
            ok: false,
            kind: "image",
            method: "apple-vision",
            charCount: 0,
            wordCount: 0,
            avgConfidence: 0,
            inkRatio: 0,
            isBlank: true,
            borderline: false,
            previewText: "",
            reason: "Không thể giải mã file ảnh. Ảnh có thể bị hỏng hoặc sai định dạng."
        ))
    }

    let metrics = analyzeBlankAndInk(cgImage: cgImage)
    if metrics.isBlank {
        emit(OcrResult(
            ok: false,
            kind: "image",
            method: "apple-vision",
            charCount: 0,
            wordCount: 0,
            avgConfidence: 0,
            inkRatio: metrics.inkRatio,
            isBlank: true,
            borderline: false,
            previewText: "",
            reason: "Ảnh trống hoặc chỉ có một màu nền, không có chữ viết / chữ viết tay."
        ))
    }

    let recognized = recognizeText(in: cgImage)
    let charCount = countMeaningfulChars(recognized.text)
    let wordCount = countWords(recognized.text)
    let avgConf = recognized.avgConfidence
    let ok = charCount >= 12 && avgConf >= 0.25
    let borderline = !ok && ((charCount >= 4 && charCount < 12) || (charCount >= 12 && avgConf < 0.25) || (charCount < 12 && metrics.inkRatio >= 0.015))
    let reason: String? = ok ? nil : "Không nhận diện được chữ viết hoặc chữ viết tay đủ rõ (cần ít nhất vài dòng ghi chép rõ nét)."

    emit(OcrResult(
        ok: ok,
        kind: "image",
        method: "apple-vision",
        charCount: charCount,
        wordCount: wordCount,
        avgConfidence: avgConf,
        inkRatio: metrics.inkRatio,
        isBlank: false,
        borderline: borderline,
        previewText: String(recognized.text.prefix(240)),
        reason: reason
    ))
}

guard CommandLine.arguments.count >= 2 else {
    emit(OcrResult(
        ok: false,
        kind: "unknown",
        method: "apple-vision",
        charCount: 0,
        wordCount: 0,
        avgConfidence: 0,
        inkRatio: 0,
        isBlank: true,
        borderline: false,
        previewText: "",
        reason: "Missing file path argument"
    ))
}

let filePath = CommandLine.arguments[1]
let url = URL(fileURLWithPath: filePath)
let ext = url.pathExtension.lowercased()

if ext == "pdf" {
    handlePDF(url: url)
} else {
    handleImage(url: url)
}
