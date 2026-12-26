# Licencias

Lo que usa esta página y no es suyo. Ningún archivo se carga de otro sitio: todo se sirve desde aquí.

| Qué | Para qué | Licencia | Cambios |
|---|---|---|---|
| [TripoSR](https://github.com/VAST-AI-Research/TripoSR), de Tripo AI y Stability AI | Imagina la forma y el color | MIT | Convertido a ONNX, comprimido y partido en trozos |
| [TripoSG](https://github.com/VAST-AI-Research/TripoSG), de VAST AI Research y Tripo AI | Imagina la forma en los detalles Equilibrado y Alto | MIT | Convertido a ONNX desde [cgb/triposg-onnx-webgpu](https://huggingface.co/cgb/triposg-onnx-webgpu), comprimido a 4 y 8 bits y partido en trozos |
| [DINOv2 ViT-L/14](https://github.com/facebookresearch/dinov2), de Meta | Parte de TripoSG que lee la foto | Apache 2.0 | Comprimido a 8 bits |
| [DINO ViT-B/16](https://github.com/facebookresearch/dino), de Meta | Parte de TripoSR que lee la foto | Apache 2.0 | Incluido en el archivo anterior |
| [ISNet (DIS)](https://github.com/xuebinqin/DIS), de Xuebin Qin y otros | Quita el fondo | Apache 2.0 | Comprimido a 8 bits y partido en trozos |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime), de Microsoft | Ejecuta las redes en el navegador | MIT | Ninguno |
| [three.js](https://github.com/mrdoob/three.js) | Muestra el modelo | MIT, en `vendor/three-LICENSE` | Rutas de importación |
| [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) | Tipografía | SIL OFL 1.1, en `vendor/bricolage-LICENSE` | Ninguno |
| [Fotos de ejemplo de TripoSR](https://github.com/VAST-AI-Research/TripoSR/tree/main/examples) | Los modelos de la portada, creados con esta página | MIT | Reducidas |

El texto de Apache 2.0 está en `vendor/apache-LICENSE`.

## MIT

TripoSR: Copyright (c) 2024 Tripo AI & Stability AI

TripoSG: Copyright (c) 2025 VAST-AI-Research and contributors

ONNX Runtime: Copyright (c) Microsoft Corporation

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
