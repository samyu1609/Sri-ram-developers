from pypdf import PdfReader

reader = PdfReader(r'c:\Users\samyuktha\Downloads\SRI RAM CITY.pdf')
print('Num pages:', len(reader.pages))
with open(r'docs\pdf_extracted_text.txt', 'w', encoding='utf-8') as out:
    for i, page in enumerate(reader.pages):
        out.write(f"\n==================== PAGE {i+1} ====================\n")
        text = page.extract_text()
        if text:
            out.write(text)
        else:
            out.write("[NO EXTRACTABLE TEXT - IMAGE/SCANNED PAGE]")
print('Extraction complete to docs/pdf_extracted_text.txt')

