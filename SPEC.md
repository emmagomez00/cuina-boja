# Especificació · Cuina Boja

**Joc cooperatiu de cuina multijugador online, en temps real, amb mapa de nivells**
Hackató · Tecnologies Intel·ligents i Arquitectura d'Empresa · UAB · Curs 2026–27

> *Spec* per donar a la IA com a context. Es pot enganxar sencera o per seccions.

---

## 0. Resum
**De 1 a 4 xefs** comparteixen una cuina en temps real, cadascun des del seu mòbil, **sempre en horitzontal**.

A l'inici, un **mapa amb 4 nivells** mostra les cuines. Cada nivell té una cuina diferent, receptes noves i un **objectiu de punts**. Si l'equip el supera, **es desbloqueja el nivell següent**.

El joc és del gènere de cuina cooperativa, però les cuines, les receptes i els personatges són originals.

---

## 1. Requisits del repte i com els complim
| # | Requisit | Com el complim |
|---|---|---|
| 01 | **Multijugador**, mínim 2, cadascun amb el seu dispositiu | Sales amb codi i QR, **màxim 4 xefs** |
| 02 | **En línia i en temps real** | Socket.IO: estat del món i posicions 20 vegades per segon |
| 03 | **Publicat a internet** | Render, pla gratuït (WebSockets) |
| 04 | **Web, amb backend i frontend** | Node.js + Express + Socket.IO; HTML + CSS + JS amb Canvas 2D i SVG |
| — | **IA obligatòria** | Spec i prompts al repositori (secció 9) |

---

## 2. Requisits funcionals

### 2.1 Jugadors
- **R1.** Una sala té com a **màxim 4 jugadors**. El cinquè rep l'error «La cuina és plena (màxim 4 xefs)».
- **R2.** Cada jugador tria un xef (6 animals). Al mapa es veu quins xefs estan agafats.

### 2.2 Mapa de nivells
- **R3.** Després d'entrar a la sala, es mostra el **mapa**: una illa amb un camí i 4 nivells.
- **R4.** Cada nivell mostra:
  - el número, la icona i el nom;
  - les estrelles aconseguides (☆☆☆ a ⭐⭐⭐);
  - un cadenat 🔒 si està bloquejat.
- **R5.** En tocar un nivell desbloquejat se'n veu la fitxa: descripció, receptes, **objectiu**, temps i millor puntuació. En tocar-ne un de bloquejat, surt un avís amb els punts que calen al nivell anterior.
- **R6.** Només l'**amfitrió** pot començar un nivell, i només si està desbloquejat. El servidor també ho valida.

### 2.3 Progrés i desbloqueig
- **R7.** El progrés és `{ unlocked, best[] }`: l'últim nivell desbloquejat i la millor puntuació de cada nivell.
- **R8.** El progrés es guarda a `localStorage` de cada dispositiu. Qui **obre** la cuina l'envia en entrar (i el servidor el valida). Tots els jugadors el desen quan canvia.
- **R9.** En acabar un nivell:
  - si `punts ≥ objectiu`, **passa** i es desbloqueja el següent;
  - sempre s'actualitza la millor puntuació.
- **R10.** Pantalla de resultats:
  - estrelles i punts sobre l'objectiu;
  - el missatge «🔓 Nova cuina desbloquejada», o els punts que falten;
  - botons **Següent nivell** (si està desbloquejat), **Repetir** i **Mapa**, només per a l'amfitrió.

### 2.4 Nivells
| # | Cuina | Ingredients | Estacions | Receptes | Objectiu | Estrelles | Temps |
|---|---|---|---|---|---|---|---|
| 1 | 🍔 La Cantina | tomàquet, enciam, pa, carn | 🔪 🔥 | Amanida, Hamburguesa, Completa | 80 | 80/160/240 | 2:30 |
| 2 | 🍕 La Pizzeria | massa, formatge, tomàquet, pa | 🔪 **♨️ forn** | Pa amb tomàquet, Focaccia, Margarita | 90 | 90/170/250 | 2:30 |
| 3 | 🍣 Sushi Bar | arròs, peix, nori, cogombre | 🔪 🔥 (en illes) | Sashimi, Nigiri, Maki | 80 | 80/150/220 | 2:30 |
| 4 | 🎪 Festival Final | 8 ingredients | 🔪 🔥 ♨️, **cuina partida** | Amanida, Hamburguesa, Margarita, Nigiri | 100 | 100/190/280 | 3:00 |

### 2.5 Ingredients
| Ingredient | Preparació | Temps |
|---|---|---|
| Tomàquet, enciam, formatge, peix, cogombre | tallar 🔪 | 2,5 s |
| Carn | fogó 🔥 | cuita als 5 s, cremada als 13 s |
| Arròs | fogó 🔥 | cuit als 6 s, cremat als 15 s |
| Massa | forn ♨️ | cuita als 7 s, cremada als 16 s |
| Pa, alga nori | cap (van directes al plat) | — |

Una estació només accepta els ingredients que hi corresponen. Si no, surt un avís.

### 2.6 Receptes
| Recepta | Ingredients | Punts | Temps de la comanda |
|---|---|---|---|
| 🥗 Amanida | enciam + tomàquet tallats | 20 | 60 s |
| 🍔 Hamburguesa | pa + carn | 30 | 70 s |
| 🍔 Completa | pa + carn + enciam + tomàquet | 50 | 85 s |
| 🥖 Pa amb tomàquet | pa + tomàquet | 20 | 55 s |
| 🫓 Focaccia | massa + formatge | 35 | 75 s |
| 🍕 Margarita | massa + tomàquet + formatge | 50 | 90 s |
| 🍣 Sashimi | peix | 15 | 50 s |
| 🍣 Nigiri | arròs + peix | 30 | 70 s |
| 🍙 Maki | arròs + nori + cogombre | 45 | 85 s |

- **Propina:** `punts × 0,5 × temps restant / temps total`.
- **Comanda caducada:** −10 punts. La puntuació mai baixa de 0.
- Dues receptes no poden tenir mai el mateix conjunt d'ingredients (es comprova automàticament).

### 2.7 Mòbil en horitzontal
- **R11.** En la primera interacció (Crear, Entrar o Jugar), el joc demana `requestFullscreen()` i `screen.orientation.lock('landscape')`. Android ho permet.
- **R12.** Si el mòbil continua en vertical (iPhone o lock no permès), les pantalles de mapa, partida i resultats es **giren 90° amb CSS**: `@media (orientation: portrait) and (pointer: coarse)`.
- **R13.** Amb la pantalla girada, el **joystick transforma el vector del dit**: `x = dy` i `y = −dx`, perquè el moviment encaixi. La mida del canvas es calcula amb `clientWidth` i `clientHeight`, que no es veuen afectats per la rotació.
- **R14.** Disseny en horitzontal:
  - a la partida, les comandes van en una columna a l'esquerra, amb el joystick a sota;
  - la cuina s'arrima a l'esquerra i els botons AGAFAR i TALLAR van en una franja a la dreta, sense tapar la finestra de servei;
  - al mapa, la fitxa del nivell va en una columna al costat quan la pantalla és baixa.

---

## 3. Arquitectura
```
┌──────── Frontend (mòbil) ─────────┐        ┌──────── Backend (Render) ─────────┐
│ client.js                          │  WS    │ server.js                          │
│  · mapa SVG de nivells             │ ─play─►│  · sales (màx. 4), progrés         │
│  · moviment propi (moveChef)       │ ─pos──►│  · valida posicions i accions      │
│  · Canvas: cuina, xefs, objectes   │ ─grab─►│  · tick 20/s: fogons, forns, tall, │
│  · progrés a localStorage          │ ◄state─│    comandes, temps, punts          │
│ shared.js (ingredients, receptes,  │ ◄room──│  · endGame: estrelles, desbloqueig │
│   nivells, col·lisions)            │        │                                    │
└────────────────────────────────────┘        └────────────────────────────────────┘
```

---

## 4. Proves (criteris d'acceptació)
| # | Prova | Resultat esperat |
|---|---|---|
| T1 | Entren 4 jugadors i un cinquè ho intenta | El cinquè rep «La cuina és plena» |
| T2 | Obrir una cuina sense progrés | Mapa amb el nivell 1 obert i els nivells 2–4 amb 🔒 |
| T3 | Tocar un nivell bloquejat | Avís amb els punts que calen al nivell anterior |
| T4 | Acabar el nivell 1 per sota de 80 | «Us han faltat X punts» i el nivell 2 continua bloquejat |
| T5 | Acabar el nivell 1 amb 80 o més | «🔓 Nova cuina desbloquejada: La Pizzeria» i botó Següent nivell |
| T6 | Tornar a obrir el joc al mateix dispositiu | El nivell 2 continua desbloquejat (`localStorage`) |
| T7 | Pizzeria: massa al forn 7 s | Massa cuita. Amb formatge i tomàquet, Pizza margarita |
| T8 | Mòbil en vertical | El mapa i la partida es veuen en horitzontal (girats) |
| T9 | Joystick amb la pantalla girada | El xef es mou en la direcció en què es mou el dit |
| T10 | Els botons tàctils | No tapen la cuina ni la finestra de servei |

---

## 5. Pla de treball (2 h 30 min)
| Temps | Fita |
|---|---|
| 0:00 – 0:20 | Spec, rols, repositori i Render |
| 0:20 – 0:45 | «Hola món» desplegat amb 2 mòbils |
| 0:45 – 1:30 | Nivell 1 complet: col·lisions, agafar i deixar, tallar, fogó, comandes |
| 1:30 – 2:00 | Mapa de nivells, progrés, nivells 2–4 (només dades: mapes i receptes) |
| 2:00 – 2:20 | Proves en mòbils reals en horitzontal |
| 2:20 – 2:30 | Presentació |

## 6. Ús de la IA (resum per a la presentació)
- **Dades separades del codi:** els nivells, els ingredients i les receptes viuen a `shared.js`. Afegir un nivell nou és afegir dades, no codi. Per comprovar que cada nivell té les caixes i estacions que necessiten les seves receptes, la IA va generar un script de validació.
- **On ha fallat o calia vigilar:**
  - una recepta triada a l'atzar dins d'un `find()` feia caure el servidor;
  - el joystick amb la pantalla girada movia el xef en una direcció equivocada fins que es va transformar el vector del dit;
  - els botons tàctils tapaven la finestra de servei.
