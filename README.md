# ALTAF Textile Designer · Image to Text
A static mobile OCR tool by ALTAF Textile Designer. All image processing and recognition run in your browser. Pinned Tesseract.js scripts/model downloads need an internet connection when not cached. No account, upload endpoint, or API key.
 
Run locally: `python3 -m http.server 8000`. For GitHub Pages, after these files are in the repository, open **Settings → Pages → Deploy from a branch → main → /(root) → Save**. Find the verified live link under Settings → Pages after the deployment succeeds. The source repository URL is not the website URL.

English includes Roman Hinglish; choose Hindi + English for mixed Devanagari and Latin text. Select the script manually for Gujarati, Urdu, Arabic, Marathi, Bengali, or Punjabi (Gurmukhi). Check OCR for mistakes before sharing. Sample artwork is synthetic. Tesseract.js and its language models are separately licensed, linked from the OCR dependency's repository.

## Test branch: amount review and suggested crop
Auto Crop looks for white text labels, not all sources of text. Preview and confirm the region before extracting. Check amount displays the recognized value and the original line when OCR can match one, or the selected image otherwise. Confirm amount is a manual edit; no OCR amount is silently changed.

The separate auto-symbol test attempts the compact ﷺ mark in high-contrast yellow-on-dark Latin text; it matches the image shape, not a name. It is not a universal mixed-script recognizer. Manual Insert ﷺ is still available. The matching templates are glyph renderings from Noto Naskh Arabic Regular/Bold.

Auto Detect checks supported scripts, then refines recognition with the closest language group. Hindi and Marathi, and Arabic and Urdu, share scripts and are grouped rather than claimed to be individually identified. The initial download is larger than manual mode. Short, decorative, or mixed text can still need manual selection. Drag the crop interior to move, and corners to resize; Fine adjust (%) provides keyboard-friendly precise input.

Emoji recognition is experimental and intentionally limited: supported high-confidence colour matches include red heart, thumbs-up, fire, star, laughing, smiling, heart-eyes, folded hands, and green check. Fonts/styles, pale symbols (such as a white dove), cropped symbols, and similar icons can be missed. It does not invent unknown emoji. The recognition templates are renderings from Noto Color Emoji. The tool may retain OCR artifacts near unsupported marks.


## Direct selection test
Upload an image, drag directly around the text on the preview, and release. The selected area is immediately read without pressing Apply or Extract. Drag the selection to move it; drag a corner to resize it. Read whole image is the keyboard-accessible alternative. Auto language remains the default. The existing emoji behavior is unchanged.

Daily-use test: pinch with two fingers to zoom, then drag with one finger to read; Reset zoom brings the whole image back. Review text shows amounts and some low-confidence words. Confirm edit only changes the selected text after you choose it. Keep this text holds the current edit in memory for this image; Copy all combines kept parts with the current result. A new image clears the kept parts.
