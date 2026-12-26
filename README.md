# NeuralForge 3D

Convierte la foto de un objeto en un modelo 3D con color, dentro del navegador:
**https://reevyx.github.io/neuralforge3d/**

- Gratis, sin registro y sin instalar nada.
- La foto no sale de tu equipo: la IA corre en él, no en un servidor.
- Usa la tarjeta gráfica si el navegador lo permite (WebGPU) y, si no, el procesador.
- La primera vez descarga la IA. Después funciona incluso sin internet.
- El resultado se descarga en GLB, que abren Blender, Unity, Godot y muchos otros.

## Para que salga bien

Un solo objeto, entero, con el fondo liso y buena luz. Mejor de frente o un poco girado.

## Límites

- La parte que no se ve en la foto la imagina la IA: es verosímil, no una medida.
- Los reflejos y las sombras de la foto quedan pintados en el modelo.
- Los detalles muy finos, como cables o antenas, pueden perderse o salir partidos.

## Probarlo en tu equipo

Sirve la carpeta con cualquier servidor web local, por ejemplo `npx http-server`, y abre la dirección que indique.

## Con qué está hecho

TripoSR, ISNet, ONNX Runtime Web y three.js. Las licencias están en [LICENCIAS.md](LICENCIAS.md).
