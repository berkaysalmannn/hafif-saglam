# 3D model and 2D muscle map

`public/models/muscles.glb`, `src/assets/muscles-*.svg`, the body plates in `maps/`, the app icons in
`icons/`, the Android launcher and splash images, and the README screenshots are adapted from:

- "Z-Anatomy, the libre 3D atlas of anatomy", CC BY-SA 4.0. https://github.com/Z-Anatomy/Models-of-human-anatomy
- Based on "BodyParts3D", (c) The Database Center for Life Science, CC BY 4.0.
- Mesh conversion: 3D Anatomy Atlas data release 1.2.0, https://github.com/authorOd/3d-anatomy-atlas

Changes: structures regrouped into 34 training muscles, left and right merged, fasciae and
bursae removed, the oblique aponeurosis opened over the rectus abdominis, the right pectoral
mirrored to the left, meshes simplified, 2D silhouettes traced from the same model. The plates and icons are
rendered from the model with a new head, outlines and muscle shading, then repainted with Google Gemini.
The form videos in `videos/` were made with Google Gemini.

All of these images and models are licensed under CC BY-SA 4.0: https://creativecommons.org/licenses/by-sa/4.0/
The application source code is licensed separately.
