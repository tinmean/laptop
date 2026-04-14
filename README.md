# Acer Laptop DPP Repair Demo

This repo is a static GitHub Pages demo for an Acer laptop Digital Product Passport workflow.

It demonstrates:

- public laptop DPP page
- BestAI repair record update flow
- simulated upload of the repair record to `dpp.moenv.gov.tw`

## Site URL

- `https://tinmean.github.io/laptop/`

## Routes

- Home: `/`
- Public DPP: `/p/01/{gtin}/21/{serial}`
- Repair demo: `/repair/01/{gtin}/21/{serial}`
- Upload demo: `/upload/01/{gtin}/21/{serial}`

## Local Run

```bash
python3 -m http.server 8000
```

Open:

- `http://localhost:8000/`
- `http://localhost:8000/p/01/04711234560011/21/TM14P-240301-000123`

## Notes

- Static hosting only
- No backend, no database
- Repair updates and upload results are simulated with `localStorage`
- `404.html` handles GitHub Pages deep links
