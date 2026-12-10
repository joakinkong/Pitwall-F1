# 35 Racing (versión web)

Minijuego de PIT WALL: carreras 2D estilo F1 arcade, en el navegador, de 1 a 2 personas en la misma PC (pantalla dividida) contra bots. Sin red. Es un port del juego de escritorio 35 Racing (Java + LibGDX, proyecto final de Programación sobre Redes); la documentación del proceso está en ese repositorio (etapa 22).

- Jugar: abrir `index.html` desde un servidor (los módulos ES no andan con doble clic). Desde la carpeta `docs`: `python -m http.server 8765` y entrar a `http://localhost:8765/juego/`.
- Controles: J1 con W A S D, J2 con las flechas (con un solo jugador sirven las dos). Esc vuelve a la configuración.
- Opciones: personas (1 o 2), cantidad de autos (hasta 22), qué bots y de qué nivel, circuito o calendario, vueltas, modo de grilla (a mano, clasificación o al azar) y carrera o torneo.

## Estructura

- `js/`: las reglas (`auto`, `circuito`, `carrera`, `bots`, `torneo`, `organizador`), el dibujo (`vista`, `entorno`, `hud`) y las pantallas (`ui`, `main`).
- `circuitos/`: los 24 circuitos de 2026 en JSON vectorial.
- `sprites/`: atlas del entorno.
- `tests/`: pruebas con Node (`node tests/prueba_circuitos.mjs`, `prueba_organizador.mjs`, `prueba_niveles.mjs`, `prueba_nucleo.mjs`, `prueba_entorno.mjs`).

## Créditos

- Trazados de circuitos: [f1-circuits-svg](https://github.com/julesr0y/f1-circuits-svg) de Jules Roy, licencia CC BY 4.0.
- Sprites del entorno: Modern Exteriors de LimeZu. Es un pack pago: revisar su licencia antes de redistribuirlo.
- Proyecto escolar sin fines de lucro, no afiliado a la Fórmula 1.
