# Puskar Dhungana · Personal portfolio

A single-page portfolio and a small interactive type experiment. Native HTML, CSS, JavaScript modules and Canvas 2D. All fonts and media are local. No framework, build step, package install, analytics service or backend is required.

## Run locally

From the folder containing `index.html` and `.git`, run

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Visit [the local portfolio](http://127.0.0.1:8000/). In the parent workspace, enter the repository with `cd portfolio` first. Refresh after saving. Use Ctrl+C to stop a server started in your terminal. Serve over HTTP because browsers can block ES modules opened via `file://`. Clipboard access generally needs localhost or HTTPS.

## Structure

| File | Responsibility |
| --- | --- |
| `index.html` | Semantic content, project records, fallback text, native dialogs, early theme selection, social metadata and Person schema |
| `style.css` | Theme and spacing tokens, local font definitions, responsive layout, focus and animation rules |
| `script.js` | System and saved preferences, menu and anchors, Nepal time, clipboard feedback, dialog management and drawing surface lifecycle |
| `js/sample.js` | Font measurement, text rasterization, grid sampling, outline detection and the signature wave |
| `js/type.js` | Pointer and keyboard impulses, spring motion, partial canvas redraws and suspension |
| `js/lab.js` | Type Lab text, layout, style, sliders, pulse and reset |
| `js/projects.js` | Enhances the project articles with a shared detail dialog and optional interactive previews |
| `assets/fonts/` | Latin WOFF2 fonts and their original SIL Open Font Licenses |
| `images/` | Original photograph, responsive WebP copies, icons and the 1200 × 630 sharing image |

## Personal content

Edit the visible text and links in `index.html`. The copy button reads the email link text, so keep it consistent with the `mailto:` destination. Keep GitHub and LinkedIn links in sync with the Person JSON-LD. Use the college city for the institution only. The general location is Nepal. The clock uses `Asia/Kathmandu`.

The visible name falls back to the real H1. If it changes, also update the signature lines in `script.js`, the default Type Lab text in `index.html`, accessible labels, page metadata and the share image. The orange wave is designed for two lines with a shorter first line. Omit the `signature` option for other arrangements.

The About section uses two optimized sizes of the original photograph. See [asset notes](assets/README.md). A direct email link works without a form handler. Add a résumé link only when there is a real document to link to.

## Add a project

Each `article.project` inside `.projects` is a complete record. Duplicate the article. The script reads those records from the document so that the preview, detail view and no-script version share one source. No JavaScript list needs updating.

1. Edit the category, status, H3 title, description and technology list. The project number follows the article order.
2. For an interactive letter specimen, change `data-preview="Aa"` to a short sample and update its fallback span. For a screenshot, remove `data-preview` and replace everything inside `.cover` with an image. Include `width`, `height`, a meaningful `alt` and `loading="lazy"`. The cover crops to fit, so keep the focal point near the center.
3. Keep the `details`, `summary` and `.story` elements. Write H4 headings and paragraphs covering the problem, architecture, decisions, trade-offs and what you learned. The dialog promotes these headings to H3.
4. Keep `.project-links`. Replace the portfolio's Type Lab button with a real demo link where available. Include only verified URLs. Use `rel="noopener noreferrer"` with `target="_blank"`. Avoid adding duplicate IDs within an article.
5. Test the article at narrow widths and open its case study with the keyboard.

## How the lettering works

The web font loads before sampling. A small, detached canvas draws each line at three samples per grid cell. Ink coverage determines each point's radius. For the name, the sampler positions glyphs by their measured ink bounds so adjacent diagonals stay separate. For custom text it shapes whole lines. A seeded family of sine curves fans out from the R and stays stable across theme changes.

Canvas 2D supports a regular grid, native font shaping and bounded redraws without a GPU shader setup or a DOM element for each dot. Sampling reads the detached bitmap only on geometry changes. The site displays a real H1 before the first successful frame and keeps it available to screen readers.

The engine stores home coordinates, size and color in one typed array and displacements and velocities in another. A pointer sweep repels dots according to their distance from the motion segment. The exact critically damped spring solution brings each point back without oscillation. Subsequent frames repaint the rectangle enclosing old and new positions. One final full redraw restores the same antialiasing at rest. No idle animation loop runs. Intersection and page visibility events pause hidden surfaces.

### Customize the experiment

- Adjust `defaults` in `js/sample.js` to change initial density, relative size, radius and force. Keep the ranges in `js/lab.js` consistent.
- The three style keys are `dots`, `pixels` and `outline`. The outline sampler keeps points near transparent neighbors. A denser grid improves thin edges at a higher drawing cost.
- Edit the phase and amplitude in `plume()` to change the wave. Adjust the spring frequency in `TypeField.draw()` for faster or slower recovery.
- Set palettes, font stacks, layout widths and timing in the first block of `style.css`. If the paper color changes, update the early theme color in `index.html` as well.
- The lab limits input to 24 UTF-16 units and balances it across one or two lines. Custom text stays in the current dialog. Only the theme preference persists locally.

## Accessibility and verification

Use Tab to reach the skip link, navigate the header and operate the experiment. Arrow keys change styles and slider values. **Pulse type** sends a horizontal impulse through the sample. Escape closes a menu or dialog and restores focus. With reduced motion, the text stays still and motion-only controls are disabled or hidden. The text, density, size and style controls still work. A vertical touch gesture on the artwork scrolls the document normally.

Before publishing, test light and dark mode, text zoom, small phones, landscape and desktop. Verify the heading and native case study with JavaScript off. Check that resetting the lab, resizing the viewport and returning to a backgrounded tab preserve a readable composition. Test clipboard denial as well as success. Use browser performance tooling on the target host to check loading, layout stability and interaction cost.

## Static hosting

Serve the repository's public site files on an HTTPS static host with JavaScript modules served using a JavaScript MIME type. Preserve the relative paths for `index.html`, `style.css`, `script.js`, `js/`, `assets/fonts/` and `images/`. Exclude `.git`, test reports and any private material. The site supports deployment under a subdirectory. Configure compression and cache revalidation on the host if available.

Once the public URL is verified, set an absolute canonical link, `og:url`, the Person URL and absolute `og:image` and `twitter:image` URLs. Relative image paths are temporary and some social crawlers require absolute URLs. Validate a share preview on the deployed URL. A sitemap can be added at that point if the site grows beyond this page. No production host is assumed.
