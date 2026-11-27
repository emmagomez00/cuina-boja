# 🍳 Cuina Boja

Joc **cooperatiu de cuina multijugador online**, en temps real. **De 1 a 4 xefs** comparteixen una cuina: preparen ingredients, cuinen, emplaten i serveixen les comandes abans que caduquin. Hi ha un **mapa amb 4 nivells**: si l'equip arriba a l'objectiu de punts, es desbloqueja una cuina nova amb receptes noves. Fet per a la Hackató TIAE (UAB).

## Com es juga
1. Un jugador **obre una cuina**: surt un codi de 4 lletres i un QR. La resta hi entra des del mòbil, fins a **4 xefs**.
2. Al **mapa de nivells**, cadascú tria el seu xef i l'amfitrió tria un nivell desbloquejat.
3. Cada nivell té un **objectiu de punts**. Si el supereu, **es desbloqueja el nivell següent** 🔓.
4. El progrés (nivells desbloquejats i millors puntuacions) **es guarda al dispositiu** de qui obre la cuina.

## Nivells
Cada cuina només serveix plats del seu tipus, amb diverses variants.

| # | Cuina | Entorn 3D | Plats | Objectiu |
|---|---|---|---|---|
| 1 | 🍔 **La Cantina** | Jardí | Hamburguesa clàssica, amb formatge, amb enciam i completa | 80 punts |
| 2 | 🍕 **La Pizzeria** | Plaça amb llimoners, **forn ♨️** | Pizza marinara, de formatge, margarita i de bolets | 90 punts |
| 3 | 🍣 **Sushi Bar** | Sobre l'aigua, amb nenúfars | Sashimi, Nigiri, Maki de cogombre | 80 punts |
| 4 | 🎪 **Festival Final** | Festa amb banderetes; **cuina partida** | Els millors plats de cada cuina | 100 punts |

### Receptes
| Plat | Ingredients | Punts |
|---|---|---|
| 🍔 Hamburguesa clàssica | pa + carn cuita | 30 |
| 🍔 Hamburguesa amb formatge | pa + carn cuita + formatge | 40 |
| 🍔 Hamburguesa amb enciam | pa + carn cuita + enciam | 40 |
| 🍔 Hamburguesa completa | pa + carn cuita + enciam + tomàquet | 55 |
| 🍕 Pizza marinara | massa al forn + tomàquet | 30 |
| 🍕 Pizza de formatge | massa al forn + formatge | 35 |
| 🍕 Pizza margarita | massa al forn + tomàquet + formatge | 50 |
| 🍕 Pizza de bolets | massa al forn + tomàquet + formatge + bolets | 65 |
| 🍣 Sashimi | peix tallat | 15 |
| 🍣 Nigiri | arròs cuit + peix tallat | 30 |
| 🍙 Maki de cogombre | arròs cuit + alga nori + cogombre tallat | 45 |

Els ingredients que es tallen (tomàquet, enciam, formatge, peix, cogombre, bolets) cal tallar-los abans. Si serviu ràpid hi ha propina, de fins a un 50% més. Cada comanda que caduca resta 10 punts.

### Abans de cada partida
Surt una pantalla **«Com es juga»** amb els passos, les receptes del nivell (amb com es prepara cada ingredient), els controls i l'objectiu. La partida comença quan tots els xefs han premut **«Estic llest»** (o l'amfitrió prem «Començar ja»), amb un compte enrere 3, 2, 1.

### So
Música i efectes generats amb Web Audio (sense fitxers): música alegre durant la partida, **música intensa als últims 30 segons**, i sons en entregar una comanda, en perdre-la, en cremar-se el menjar, en guanyar o perdre el nivell. Botó 🔊 per silenciar.

### Estacions
- **Caixes:** donen ingredients. El pa i l'alga ja estan llestos: si portes un plat, van directes al plat.
- **Taula de tallar** 🔪: tomàquet, enciam, formatge, peix i cogombre. Cal mantenir premut Tallar uns 2,5 s.
- **Fogó** 🔥: carn (cuita als 5 s, es crema als 13 s) i arròs (cuit als 6 s, es crema als 15 s).
- **Forn** ♨️: massa (cuita als 7 s, es crema als 16 s).
- **Plats** 🍽️, **finestra** 🛎️ per servir i **escombraries** 🗑️.

### Controls
| | Teclat | Mòbil (sempre en horitzontal) |
|---|---|---|
| Moure's | WASD / fletxes | Joystick |
| Agafar / deixar / servir | Espai o E | Botó ✋ AGAFAR |
| Tallar (mantenir) | F, Ctrl o Shift | Botó 🔪 TALLAR |

### Mòbil en horitzontal
- En entrar, el joc demana **pantalla completa** i intenta **bloquejar l'orientació en horitzontal**. Android ho permet.
- Si el navegador no ho permet (iPhone) i el mòbil està en vertical, el mapa, la partida i els resultats **es giren 90° amb CSS**. El joystick també es gira perquè el moviment del dit encaixi amb el joc.
- A la partida, les comandes van en una columna a l'esquerra, i el joystick i els botons queden a sota i a la dreta, sense tapar la cuina.

## Gràfics 3D
- **Mapa de nivells 3D:** una illa envoltada d'aigua amb un camí de pedres i una caseta per a cada cuina (cantina, pizzeria, pagoda de sushi i carpa del festival). El vostre xef camina pel camí fins al nivell triat. Els nivells bloquejats es veuen grisos amb 🔒.
- **Pantalla inicial i totes les pantalles en horitzontal** al mòbil.
- **Three.js** (servit des de `node_modules`), amb ombres i llums: cada cuina té un entorn propi (jardí, plaça, aigua, festival), un edifici al fons, fanals i decorats.
- Cada xef porta un anell del seu color; sobre els plats surten bombolles amb el que porten; barres de progrés en tallar, cuinar i enfornar.
- El disseny és propi, inspirat en el gènere de jocs de cuina cooperatius.

## Arquitectura
```
Mòbil / navegador (frontend)                  Servidor Node.js (backend)
index.html · style.css                        server.js
shared.js  ◄── compartit ──►                  shared.js (ingredients, receptes, nivells, col·lisions)
client.js: mapa de nivells, moviment, ◄─WS─►  · sales (màx. 4), progrés i desbloqueig
           Canvas, comandes, joystick          · objectes, fogons, forns, tall, comandes, punts
           progrés a localStorage              · difon l'estat 20 vegades per segon
```

### Missatges (Socket.IO)
| Client → servidor | Servidor → client |
|---|---|
| `join` (nom, codi, progrés guardat), `chef`, `play` (nivell), `map` | `room` (sala, progrés, resultat) |
| `pos`, 20 vegades per segon · `grab` (+posició) · `use` on/off (+posició) | `state` (xefs, objectes, comandes, punts, temps), 20 vegades per segon |
| | `toast`, `served` |

## Executar en local
```bash
npm install
npm start          # http://localhost:3000
```

## Publicar a Render (gratis)
1. Puja la carpeta a GitHub.
2. A render.com: **New → Web Service** → el repositori. Runtime Node, Build `npm install`, Start `npm start`, pla Free.
3. ⚠️ El pla gratuït s'adorm: obre la URL 2 o 3 minuts abans de presentar.
