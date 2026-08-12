
content = open(r'c:\W\MCA\s4\Intelicore ERP\frontend\components\LandingNavbar.tsx', encoding='utf-8').read()
print(f'Open: {content.count("{")}')
print(f'Close: {content.count("}")}')
