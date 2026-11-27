# XCAT-3

Project webpage for **XCAT-3: A Comprehensive Library of Personalized Digital Twins Derived from CT Scans**.

Live at: [https://xcat-3.github.io](https://xcat-3.github.io)

## Features

- **Phantoms tab** — Title page with authors, affiliations and links (paper, code, phantom requests); abstract; an interactive 3D anatomy viewer with sex / race / BMI / age filtering over 2,500+ computational phantoms derived from CT scans; a phantom-diversity figure; and a copyable BibTeX entry.
- **Respiratory Motion tab (`/#motion`)** — 4D respiratory motion showcase featuring:
  - **Anatomical Motion**: synchronized 3D surface renders across complete anatomy, ribcage & costal cartilage, pulmonary airways & vessels, and musculature (with a `Solid` / `Inside–Outside` diaphragm & chest-wall toggle).
  - **Dynamic 4D CT**: side-by-side 3D anatomy and dynamic thoracic 4D CT on a single anonymized example (`XCAT3-033`).
  - **100 Breathing Digital Twins (`XCAT3-001`–`XCAT3-100`)**: 50 female and 50 male phantoms spanning ages 13–85 yr, heights 1.49–1.93 m, and BMI 17.6–41.8 kg/m², rendered at relative physical scale from 3D surface segmentations, plus an interactive **Population Distribution** (`Height × BMI`) explorer.

## Repository layout

| Path | Purpose |
| --- | --- |
| `index.html` | Main project page (`Phantoms` and `Respiratory Motion` tabs). |
| `static/css/xcat.css` | Editorial academic stylesheet and design tokens. |
| `static/js/motion-wall.js` | Living Wall controller, viewport-virtualized video synchronizer, and anthropometry plot. |
| `static/motion/` | Anonymized 100-twin 3D segmentation WebMs, posters, cohort metadata (`cohort.json`), and single thoracoabdominal 4D CT warp demo. |
| `webapp.html`, `assets/` | Bundled interactive 3D phantom viewer embedded as an iframe. |
| `static/phantoms/`, `static/draco/` | Static 3D phantom `.glb` meshes, `database.json`, and Draco decoder. |
| `static/svg/` | Phantom-diversity figure. |

## Run locally

The viewer loads assets from the repository root:

```bash
python3 -m http.server 8105
```

Then open <http://localhost:8105/> (or <http://localhost:8105/#motion> for the Respiratory Motion tab).

## Paper

Dahal, L. et al. *XCAT 3.0: A comprehensive library of personalized digital twins derived from CT scans.* Medical Image Analysis, 2025.
[https://doi.org/10.1016/j.media.2025.103636](https://doi.org/10.1016/j.media.2025.103636)

## Contact

Lavsen Dahal | Duke University · Center for Virtual Imaging Trials
