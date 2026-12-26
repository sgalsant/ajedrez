# Conquista el tablero (propuesta, sin implementar)

Actividad para toda la clase con la pantalla táctil. Planteada y simulada el 26-12-2026; **pendiente de retomar**. En la aplicación no hay nada hecho.

![Boceto](boceto.png)

El boceto muestra la fase de conquista. La batalla final todavía no está dibujada.

## Por qué

- Aprovecha algo que un tablero de madera no puede hacer: cada toque pinta el tablero entero, a la vista de toda la clase.
- Participa mucha gente: hasta 18 personas por ronda salen a la pantalla (14 colocando y 4 atacando) y el resto debate con su equipo.
- Basta con saber cómo se mueven las piezas. Se practican el dominio de casillas, las líneas abiertas y cerradas, proteger las piezas y calcular cambios.

## Reglas

Dos equipos, Azul y Naranja, con 7 piezas cada uno: dama, dos torres, dos alfiles y dos caballos. No hay reyes ni peones.

1. **Conquista.** Por turnos, el equipo debate 20 segundos y una persona distinta coloca una pieza en cualquier casilla libre. En esta fase no se come.
   - Las casillas que alcanza una pieza toman el color de su equipo. Las torres, los alfiles y la dama no saltan: una pieza en medio corta el paso.
   - Una casilla alcanzada por los dos equipos queda a rayas, en disputa, y no puntúa para nadie.
   - Una casilla ocupada es del equipo de la pieza que está en ella, aunque el rival la alcance.
2. **Batalla final.** Cada equipo tiene 2 ataques, alternos. Ataca primero quien empezó la conquista, para compensar la ventaja de colocar la última pieza. Se puede renunciar a un ataque.
3. **Cadena.** Si un equipo come, el otro decide si come en esa misma casilla o se planta; después decide el primero, y así hasta que alguien pare o no pueda comer. Toda la cadena cuenta como un solo ataque.
4. **Puntos.** Casillas del propio color al terminar + valor de las piezas comidas: caballo 3, alfil 3, torre 5, dama 9.
5. **Dos rondas,** cambiando quién empieza, y se suman los puntos.

Ejemplo de cadena: una torre come una dama (+9) y otra torre la recupera (+5). El primer equipo gana 9 a 5 en puntos, aunque pierda la torre.

## Resultados de la simulación

Equipos simulados del mismo nivel. «Gana quien empieza» cuenta los empates como media victoria; lo ideal es 50 %.

| Variante | Principiantes | Despistados | Atentos | Casi perfectos | Expertos |
|---|---|---|---|---|---|
| Sin comer | 44 % | 44 % | 40 % | 13 % | 24 % |
| Comer en cualquier turno | 85 % | 57–62 % | 55 % | 45–48 % | 64 % |
| **Batalla final, 2 ataques por equipo** | 60 % | 52–56 % | 48 % | 51 % | 45 % |

- **Comer en cualquier turno** se descarta: entre principiantes, perder una pieza pronto decide la partida (más de 50 puntos de diferencia media).
- **Con batalla final** se comen de 4 a 6 piezas por partida, y en el 53–60 % de las partidas la batalla cambia quién va ganando. Diferencia media: de 9 a 15 puntos.
- Con 1 ataque por equipo sale perjudicado quien empieza (32–50 %, salvo entre principiantes); sin límite, las diferencias suben a unos 20 puntos.
- Contar la mitad del valor de las piezas equilibra parecido: se prefiere el valor habitual, que es el que se enseña.
- **Niveles distintos:** un equipo atento gana a uno de principiantes entre el 84 y el 90 % de las veces. Hay que mezclar niveles en los equipos.

Son equipos simulados, no alumnado: sirven para descartar reglas injustas. La diversión y los tiempos hay que probarlos en clase.

Repetir la simulación: `g++ -O3 -march=native -pthread simulador.cpp -o simulador`, y `./simulador t` (posiciones de control), `a` (variantes), `b` (orden de turnos), `c` (valor de las piezas), `d` (niveles distintos), `e` (número de ataques), `f` y `g` (variante elegida).

## Para cuando se retome

- Hacer primero una versión de prueba accesible solo con un enlace, sin que aparezca en el menú.
- Avisar en pantalla de las piezas que quedan en peligro, para igualar niveles. Decidir si se puede apagar.
- Dibujar la batalla final: ataques que quedan, a quién le toca decidir y botón «Nos plantamos».
- Decidir qué pasa al agotarse los 20 segundos y si se puede corregir una pieza mal colocada.
- Los dos colores se distinguen también por las rayas y por el color de las piezas, no solo por el azul y el naranja.
- Sin nombres ni ranking, como el resto de la aplicación.

## Otras ideas que se valoraron

- **¿Qué jugarías tú?** Partidas históricas que se detienen en un momento clave; cada equipo elige entre tres jugadas con tarjetas A, B y C.
- **Ajedrez en la niebla.** Toda la clase contra la máquina; solo se iluminan las casillas que alcanzan las piezas propias.
- **El cofre.** Cada equipo resuelve un reto en papel; las soluciones son casillas que abren un cofre en la pantalla.
- **Minijuegos.** Guerra de peones, dama contra peones, «¡A la casilla!», caballo saltarín, «Cómetelo todo», «¿Está a salvo?».
- **Repaso con la máquina.** Señalar los momentos en que más cambió la ventaja y convertirlos en problemas.
