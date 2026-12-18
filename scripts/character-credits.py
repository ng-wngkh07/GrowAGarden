"""Print metadata from the original assets, preserving source attribution."""
import json
import re
import struct
from pathlib import Path

sources = Path("scripts/fetch-anime-models.mjs").read_text()
links = dict(re.findall(r'file: "([^"]+\.glb)",\s*url: "(https://[^"]+)"', sources))
print("# Cloud Garden • Nguồn mô hình 3D\n")
print("Dữ liệu từ 55 GLB gốc. Tên, tác giả và giấy phép được chép từ asset.extras khi có. "
      "Liên kết trong mã tải chỉ là đầu mối đối chiếu, chưa xác minh quyền phân phối. "
      "Các thay đổi gồm đóng gói lại, căn hướng, gắn xương và tạo dáng. RC9 dùng trang phục gốc, đã gỡ lớp phủ bổ sung. Xem [đối chiếu 41 tệp](glb-audit.md).\n")
for path in sorted(Path('public/models/characters').glob('*.glb')):
    with path.open('rb') as stream:
        stream.seek(12)
        size, kind = struct.unpack('<I4s', stream.read(8))
        assert kind == b'JSON'
        meta = json.loads(stream.read(size))['asset'].get('extras', {})
    print('##', path.name, '\n')
    for key in ('title','author','source','license'):
        if meta.get(key):
            print('-', meta[key])
    if not meta.get('license'):
        print('- Chưa có giấy phép trong metadata.')
    if path.name in links:
        print('- Tham chiếu trong mã tải', links[path.name])
    print()
