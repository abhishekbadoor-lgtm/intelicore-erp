
content = open(r'c:\W\MCA\s4\Intelicore ERP\frontend\app\page.tsx', encoding='utf-8').read()
print(f'Open: {content.count("(")}')
print(f'Close: {content.count(")")}')
