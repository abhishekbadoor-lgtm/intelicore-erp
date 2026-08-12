
import re

def check_jsx(file_path):
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Remove single line comments
    content = re.sub(r'//.*', '', content)
    # Remove multi-line comments
    content = re.sub(r'/\*.*?\*/', '', content, flags=re.DOTALL)
    # Remove strings
    content = re.sub(r'".*?"', '""', content)
    content = re.sub(r"'.*?'", "''", content)
    content = re.sub(r'`.*?`', '``', content, flags=re.DOTALL)
    
    open_braces = content.count('{')
    close_braces = content.count('}')
    
    print(f'Stripped Open: {open_braces}')
    print(f'Stripped Close: {close_braces}')
    
    if open_braces != close_braces:
        print("MISMATCH DETECTED")
    else:
        print("Balanced")

check_jsx(r'c:\W\MCA\s4\Intelicore ERP\frontend\app\page.tsx')
