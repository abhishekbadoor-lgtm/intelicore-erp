import sys
from pypdf import PdfReader

for file_path in sys.argv[1:]:
    try:
        reader = PdfReader(file_path)
        text = ""
        for page in reader.pages:
            extr = page.extract_text()
            if extr:
                text += extr + "\n"
        out_path = file_path + ".txt"
        with open(out_path, "w", encoding="utf-8") as f:
            f.write(text)
        print(f"Extracted to {out_path}")
    except Exception as e:
        print(f"Failed to extract {file_path}: {e}")
