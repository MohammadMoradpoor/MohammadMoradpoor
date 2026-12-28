# Profile artwork provenance

**Verified 2026-12-28 UTC** for every file below. The 13 names and their placement come from [the profile stack](../../data/profile.telemetry.json). Local paths are relative to this directory. Light and dark describe the **card background**. Both desktop and mobile use the same originals.

[The renderer](../../scripts/lib/toolchain-marks.mjs) embeds complete local files as data URLs. This isolates the original gradients, CSS and clip IDs. It uses proportional scaling and translation, including the empty margins of Temporal's 1200 × 1200 artboard. Python, Linux and Kubernetes retain their original intrinsic dimensions. The renderer makes no external image requests and adds no filters or replacement fills.

## Technology marks

| Technology | First-party source and file | Local file by theme | Attribution and usage |
| --- | --- | --- | --- |
| Python | [PSF logos](https://www.python.org/community/logos/) · [Two snakes](https://s3.dualstack.us-east-2.amazonaws.com/pythondotorg-assets/media/files/python-logo-only.svg) | Both [python.svg](python.svg) | Python and its logo are trademarks of the Python Software Foundation. Keep the official gradients and shadow. Follow [PSF policy](https://www.python.org/psf/trademarks/). |
| Go | [Go brand](https://go.dev/brand) · [blue wordmark](https://go.dev/images/go-logo-blue.svg) | Both [go.svg](go.svg) | Go and the Go logo are Google trademarks. Close placement alongside other marks requires review and approval under the Go guidelines. |
| TypeScript | [Microsoft branding](https://www.typescriptlang.org/branding/) · [design kit](https://www.typescriptlang.org/branding/typescript-design-assets.zip), `ts-logo-128.svg` | Both [typescript.svg](typescript.svg) | Use the primary blue mark to identify TypeScript. Keep it separate from product branding and avoid any suggestion of endorsement. |
| Temporal | [Temporal logomark](https://temporal.io/brand) · [dark ink](https://images.ctfassets.net/0uuz8ydxyd9p/3B1zR4imcNyF9oHQxT06AD/9fce8b9ead280e66c21805c58d115176/Temporal_Symbol_dark.svg) · [light ink](https://images.ctfassets.net/0uuz8ydxyd9p/6h19hCTYqrDacnDV8havze/58f49e40aa15d91f34654290ddc91e75/Temporal_Symbol_light.svg) | Light [temporal-light.svg](temporal-light.svg) · Dark [temporal-dark.svg](temporal-dark.svg) | Use Temporal's supplied colors, proportions and spacing. Follow the brand page for promotional use. |
| Model Context Protocol | [MCP Apps media](https://github.com/modelcontextprotocol/ext-apps/tree/28501ce9f6db6f3adf170915ebdbb2dac6915da3/media), `mcp.svg` and `mcp-white.svg` | Light [mcp-light.svg](mcp-light.svg) · Dark [mcp-dark.svg](mcp-dark.svg) | Preserve all three strokes on the 180 × 180 canvas. See the [repository license notice](licenses/mcp.txt) for MIT and Apache-2.0 terms and CC BY 4.0 documentation terms. |
| PyTorch | [PyTorch project icon](https://github.com/pytorch/pytorch_sphinx_theme/blob/74f5f694a2ae380cee2e5212fc98ed81bab50c51/images/logo-icon.svg) · [Foundation guidance](https://pytorch.org/brand-guidelines/) | Both [pytorch.svg](pytorch.svg) | Retain the [theme's MIT notice](licenses/pytorch.txt). Use the standalone project symbol under the [Linux Foundation trademark guidelines](https://www.linuxfoundation.org/legal/trademark-usage). |
| LiveKit | [LiveKit brand](https://livekit.com/brand) · [black and blue](https://livekit.com/brand/LK-symbol-colored-light.svg) · [white and cyan](https://livekit.com/brand/LK-symbol-colored.svg) | Light [livekit-light.svg](livekit-light.svg) · Dark [livekit-dark.svg](livekit-dark.svg) | Use the supplied variants. LiveKit directs requests about combining brands or graphics and promotional uses to marketing@livekit.io. |
| LangChain | [LangChain brand assets](https://www.langchain.com/brand-assets) · Core Logos · `LangChain_Symbol_Black.svg` and `LangChain_Symbol_LightBlue.svg` | Light [langchain-light.svg](langchain-light.svg) · Dark [langchain-dark.svg](langchain-dark.svg) | Follow LangChain's brand guidelines. Keep the standalone symbols, colors and proportions intact. |
| Qdrant | [Brand resources](https://qdrant.tech/brand-resources/) · [primary brandmark](https://qdrant.tech/brand-kit/brand-assets/logo/qdrant-brandmark-primary.svg) | Both [qdrant.svg](qdrant.svg) | Retain the 70 × 80 canvas and three original reds. Allow an inner cube of clear space and a minimum display height of 24 px. |
| Linux | [Kernel documentation](https://docs.kernel.org/) · [Tux SVG in the kernel tree](https://github.com/torvalds/linux/blob/6199e138fe3b7479f1c6980f8407a8e0b2ade1e8/Documentation/images/logo.svg) | Both [linux.svg](linux.svg) | Larry Ewing created Tux using GIMP. Garrett LeSage drew the vector version and IFo Hancroft refined it. Keep these credits under [COPYING-logo](https://github.com/torvalds/linux/blob/master/Documentation/images/COPYING-logo). Linux is a registered trademark of Linus Torvalds. |
| AWS | [AWS homepage](https://aws.amazon.com/) · inline `aws-brand-logo` and [navigation stylesheet](https://t0.m.awsstatic.com/tmpl/awsm-rt/esm/templates/rt-global-nav/1.0.0/rt-global-nav.5db741bc02.css) | Light [aws-light.svg](aws-light.svg) · Dark [aws-dark.svg](aws-dark.svg) | The wordmark and smile identify AWS. Check the [AWS trademark guidelines](https://aws.amazon.com/trademark-guidelines/) and approval requirements before publication. |
| Docker | [Docker media resources](https://www.docker.com/company/newsroom/media-resources/) · [symbol kit](https://www.docker.com/static/docker-logos-26.zip), `symbol-ether.svg` and `symbol-zero.svg` | Light [docker-light.svg](docker-light.svg) · Dark [docker-dark.svg](docker-dark.svg) | Keep the supplied monochrome variants, half a symbol width of clearance and a display height of at least 24 px. See the [Docker trademark guidelines](https://www.docker.com/legal/trademark-guidelines/). |
| Kubernetes | [Kubernetes logo.svg](https://github.com/kubernetes/kubernetes/blob/61f9bbb9be2fa28a57aa2db9de7ccd7319a734e1/logo/logo.svg) | Both [kubernetes.svg](kubernetes.svg) | Unmodified artwork by the Kubernetes contributors, used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See the [license choices](licenses/kubernetes.txt) and [usage guidelines](https://github.com/kubernetes/kubernetes/blob/master/logo/usage_guidelines.md). |

### Asset selection and display limits

- All technology marks are SVGs. The Tux file matches the [kernel documentation asset](https://docs.kernel.org/_static/logo.svg) byte for byte. The two LangChain symbols retain the original 128 × 128 and 120 × 120 viewBoxes.
- AWS publishes its logo inline. The standalone files preserve both paths, the 477.88 × 295.80 viewBox and the orange smile (`#FF6200`). The SVG root supplies the navigation stylesheet’s `currentColor` for the letters (`#161D26` on light, `#FFF` on dark). Exporting from HTML also restores the case of `viewBox` and omits navigation accessibility attributes. The card supplies the label.
- The original Go and TypeScript designs were already correct. Their complete source files replace simplified wrappers. Python, Temporal, MCP and LiveKit now keep their original canvases and details. Qdrant uses its standalone mark. First-party artwork replaces the Simple Icons versions of PyTorch, Docker and Kubernetes.
- The files identify tools used in the profile. Source verification does not grant trademark clearance or imply sponsorship. No third-party approval was obtained. Check the conditions above, particularly Go, LiveKit and AWS, before external reuse.
- Docker and Qdrant meet the 24 px height guidance at the tested 864 px desktop and 320 px mobile widths. Embedding the whole card scales every mark. Docker can fall below that size when the host displays the desktop card below 854 CSS px or the mobile card below 319 CSS px.

## Interface icons

All rows use the [GitHub Primer Octicons](https://primer.style/octicons/) [24-unit SVG sources at revision 29e4a4b](https://github.com/primer/octicons/tree/29e4a4b83fd280f6bb05ac903e5ea36aa80001b7/icons) in both themes. Each upstream filename matches the local basename. Copyright © 2026 GitHub Inc. Retain the [MIT license](octicons/LICENSE). [The renderer](../../scripts/lib/octicons.mjs) preserves each path and uses the surrounding interface color. These symbols identify interface features and states.

| Meaning | Local file for both themes |
| --- | --- |
| GitHub Actions run count | [triangle-circle-24.svg](octicons/triangle-circle-24.svg) |
| Configured telemetry headline | [pulse-24.svg](octicons/pulse-24.svg) |
| Matruno repository | [repo-24.svg](octicons/repo-24.svg) |
| VoiceOps AI audio | [unmute-24.svg](octicons/unmute-24.svg) |
| DocIntel AI document | [file-24.svg](octicons/file-24.svg) |
| Commits and optional commits headline | [git-commit-24.svg](octicons/git-commit-24.svg) |
| Pull requests | [git-pull-request-24.svg](octicons/git-pull-request-24.svg) |
| Active workflows | [workflow-24.svg](octicons/workflow-24.svg) |
| At least one successful run | [check-circle-24.svg](octicons/check-circle-24.svg) |
| Completed runs with zero successes | [x-circle-24.svg](octicons/x-circle-24.svg) |
| No completed runs | [dash-24.svg](octicons/dash-24.svg) |
| Unavailable signal | [question-24.svg](octicons/question-24.svg) |

## Verification

[SHA256SUMS](SHA256SUMS) pins the local bytes of all 19 brand SVGs, 12 Octicons and four license notices. Run `sha256sum --check SHA256SUMS` here or `npm run verify` from the repository root. When updating artwork, compare the new file directly with its upstream source, review the terms and both rendered themes, then update the source link, verification date and corresponding checksum.
