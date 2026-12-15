# Red Rising Sim — World Bible (canon, draft v2)

> **Personal, non-commercial fan project** based on Pierce Brown's *Red Rising* saga. All characters, places and terms belong to their author. Don't publish or distribute this project.
>
> **Start point: the opening of *Red Rising*, ~737 PCE.** The Society is at its peak and nothing has broken yet. From turn 1 the simulation diverges from the books, so each seed is an alternate history.
>
> **Canon confidence:** facts are written from the books and fan-wiki summaries. Items marked *(verify)* are ones I'm unsure of. Fix them against the books or the [Red Rising Wiki](https://red-rising.fandom.com/wiki/Color) as you go. Sections marked **[SIM]** become data in `src/content/`. Numbers in those sections are *simulation tuning*, not canon.
>
> Related: [VISION.md](VISION.md) · [ARCHITECTURE.md](ARCHITECTURE.md)

---

## 1. The Society at a glance

Roughly seven centuries ago, Gold-led humanity **conquered** Earth and built **the Society**: a rigid hierarchy of fourteen genetically engineered **Colors**, each bred and marked for its function. **Golds** rule. **Reds** mine. Everyone in between knows their place.

The Society is ruled from **Luna** by the **Sovereign**, **Octavia au Lune**, through the Senate and the great houses. **Mars** is the engine of expansion. Beneath its surface, Red clans mine **helium-3**, believing they are pioneers who are making an uninhabitable Mars livable for the rest of humanity. That's **the Lie**: Mars was terraformed generations ago, and its surface is full of cities, while Reds stay slaves in the dark.

Everything connects through helium-3. Reds mine it, the Grays and Coppers who run the mines extract quota, it's shipped off Mars, it fuels the Society's fleets and terraforming, and the Golds fight over who controls the flow. The **Sons of Ares** want to break the chain.

**Calendar:** PCE. The sim starts in **737 PCE**. Turns are seasons.

```mermaid
graph LR
  LYKOS[Lykos & the mines<br/>Reds dig helium-3] -->|He-3| PHOBOS[Phobos<br/>orbital docks]
  PHOBOS -->|He-3 + tithe| LUNA[Luna / Hyperion<br/>Sovereign Octavia]
  PHOBOS -->|He-3| HOUSES[Gold houses]
  AGEA[Agea<br/>ArchGovernor Augustus] -->|quota| LYKOS
  LUNA -->|demands| AGEA
  INSTITUTE[The Institute<br/>Gold youth] -->|Peerless Scarred| HOUSES
  SONS[Sons of Ares] -.->|cells in| LYKOS
  SONS -.->|cells in| YORKTON[Yorkton]
  SONS -.->|infiltrates| INSTITUTE
  RIM[The Rim<br/>Moon Lords] -.->|uneasy loyalty| LUNA
```

---

## 2. History (as the Society tells it, and as it was)

| Era | Event | Why it matters in 737 PCE |
|---|---|---|
| **The Conquering** (~700 years ago) | Golds overthrow Earth's old order and found the Society. | The Golds' founding myth: the strong rule by right. The Society's calendar dates from it *(verify exact epoch)*. |
| **Colorization** | Humanity is engineered into Colors, each bound to a function, marked with **sigils** on the hands and by distinctive physical traits. | The legal and biological basis of everything. Color is identity, law and destiny. |
| **The Iron Rain** tradition | Legions drop from orbit in mass assault: the Society's signature way of war. | The ultimate show of Gold military power. Every Gold dreams of leading one. |
| **The Lie of Mars** | Reds are kept underground for generations, told Mars's surface is deadly and that their sacrifice is building humanity's future. | **The world's biggest secret and lever.** |
| **The Laurel** | Mining clans compete for the Laurel, the reward for the clan that mines most. In Lykos it always goes to **Gamma**. | Keeps clans divided against each other instead of united against their masters. |
| **The Institute** | Gold youths of the highest families are tested at the Institute (Mars has its own) in brutal war-games between houses named for the gods. Survivors are **Peerless Scarred**. | The gateway to Gold power and command. |
| **The Rim's autonomy** | The moons of Jupiter and Saturn, the **Rim**, are ruled by **Moon Lords** with old-fashioned traditions, loyal to Luna in name. | A faultline: a distant, proud power that tolerates the Core. |
| **The Bellona–Augustus feud** | A long blood feud between the two great Martian houses. | Mars's central political tension, which spills into the Institute and the Senate. |
| **Ares** | A terrorist figure behind the **Sons of Ares**, a Red-led resistance with agents across the Colors. Bombings across the Society are blamed on them. | The Society's bogeyman. Most Golds think the Sons are a nuisance; the Sons are planning something bigger. |
| **737 PCE: now** | Lykos is under quota pressure. Darrow, a sixteen-year-old Helldiver of Clan **Lambda**, has just married **Eo**, who believes in a free Mars. | **The sim begins here.** |

---

## 3. The fourteen Colors

Order is approximately highest → lowest. The exact ranking of the middle Colors is *(verify)*. Population share is a **[SIM] estimate**, not canon.

| Color | Role | Notes for the sim | Pop. |
|---|---|---|---|
| **Gold** | Rulers, commanders, Peerless Scarred | Engineered for size, strength, intellect and long life. Use the *au* name particle. Gold politics is the only arena they care about | 0.5% |
| **Silver** | Finance, commerce, logistics | Use the *ag* name particle. The richest, e.g. **Regulus ag Sun "Quicksilver"**, rival Gold houses in wealth | 1% |
| **White** | Clergy, judges, philosophers | Keep law and ceremony. Wed and judge Golds | 0.5% |
| **Copper** | Bureaucrats, administrators, lawyers | Run the Society's paperwork, including mine administration | 3% |
| **Blue** | Pilots, navigators, ship crews | Raised in sensory/data-link communities; essential for fleets | 2% |
| **Yellow** | Doctors, scientists, psychologists | Medicine and research | 2% |
| **Green** | Programmers, technicians | Run the digital world, holos and security systems | 3% |
| **Violet** | Artists, creatives, **Carvers** | Carvers sculpt flesh. A Violet Carver can, illegally, remake a body into another Color | 2% |
| **Orange** | Mechanics, engineers | Keep ships and machines running | 5% |
| **Gray** | Soldiers, police, legionnaires | Enforce order. Gray officers and Copper administrators run the mines day to day | 8% |
| **Brown** | Servants, domestic labor | Invisible in Gold households, so they overhear everything | 18% |
| **Pink** | Pleasure slaves, companions | Raised in **Gardens**. Trained in etiquette, which makes them invaluable to the Sons for teaching a Carved Red how to pass | 3% |
| **Obsidian** | Warrior-slaves | Huge, bred for war, kept in polar enclaves where they're taught Golds are gods | 2% |
| **Red** | Miners, manual labor | Lowest. Clans, songs, the dance. Short, hard lives. Kept ignorant by the Lie | 50% |

**lowColors** are Red, Pink, Brown and Obsidian: the fewest rights and the most resentment. **Grievance → unrest** drivers per Color are listed in §8.

---

## 4. The powers  [SIM]

Temperament maps each power to the faction-AI weights (martial / mercantile / pious / cunning; "pious" here means *traditionalist*). Starting numbers are tuning values.

| Faction | Kind | Temperament | Power | Wealth | Military | Controls |
|---|---|---|---|---|---|---|
| **The Sovereign (House Lune)** | throne | cunning | 75 | 500 | 40 | Luna, Phobos |
| **House Augustus** | house | cunning | 65 | 300 | 40 | Agea, Lykos (as ArchGovernor of Mars) |
| **House Bellona** | house | martial | 55 | 220 | 45 | Yorkton *(sim assignment, not canon)* |
| **House Telemanus** | house | martial | 35 | 120 | 30 | — (sworn ally of Augustus) |
| **House Julii** | house | mercantile | 40 | 350 | 15 | — (wealth and influence on Mars) |
| **The Rim (House Raa & the Moon Lords)** | house | pious (traditionalist) | 50 | 250 | 45 | The Rim |
| **The Sons of Ares** | rebellion | cunning | 5 | 30 | 6 | none (cells in Lykos, Yorkton, and Gold society) |
| *Earth* | — | — | — | — | — | location ruled by the Sovereign; no separate faction in v0.1 |

### The Sovereign: Octavia au Lune
Rules the Society from **Hyperion** on **Luna**. A brilliant, cold political operator who balances the great houses against each other and keeps the Core above the planets. Her grandson **Lysander au Lune** is a child at court. Her instruments include the **Olympic Knights**, the **Board of Quality Control**, the Senate, and the Society's fleets.
- **Wants:** stability, the flow of helium-3, no single house becoming strong enough to threaten Luna (Augustus least of all).
- **Connections:** distrusts Nero au Augustus's ambitions on Mars. Counts on the **Ash Lord, Magnus au Grimmus** and his daughter **Aja au Grimmus**, the Protean Knight, as her blades. Manages the Rim with care.
- **Sim actions:** `raiseQuota`, `arbitrate`, `punishHouse`, `crackdown`, `sendKnights`.

### House Augustus: ArchGovernor of Mars
**Nero au Augustus** governs Mars from **Agea**. Proud, ruthless and calculating, he values strength and loyalty in that order. His children:
- **Adrius au Augustus, "the Jackal"**: brilliant, sociopathic, despised by his father, and planning.
- **Virginia au Augustus, "Mustang"**: clever and compassionate, distant from her father, entering the Institute this year *(verify that her year aligns with Darrow's)*.
- **Wants:** Mars as his power base, more independence from Luna, and the destruction of House Bellona.
- **Connections:** blood feud with **Bellona**. **Telemanus** is sworn to him. Octavia watches him. He's responsible for Lykos's quota as ArchGovernor.
- **AI bias:** `scheme`, `invest`, `ally`.

### House Bellona
A great martial house of Mars, led by **Tiberius au Bellona**. His sons include **Karnus**, **Cassius** and **Julian au Bellona**; Cassius and Julian are in this year's Institute cohort.
- **Wants:** to overthrow Augustus's position on Mars and avenge the feud's old wounds.
- **Connections:** blood feud with **Augustus**. Courts Luna's favor *(verify alignment details)*.
- **AI bias:** `attack`, `invest`, `petition`.

### House Telemanus
**Kavax au Telemanus**, huge and good-natured, leads a house famous for loyalty and size. His son **Pax au Telemanus** enters the Institute. Sworn to **Augustus**.
- **AI bias:** follows Augustus. `ally` (Augustus) dominates; attacks only alongside him.

### House Julii
A rich Martian house *(verify current head; Agrippina au Julii is matriarch in the later books)*. Daughters **Victra au Julii** and **Antonia au Severus-Julii** (Antonia is in the Institute cohort). The house is deeply wealthy and deeply divided.
- **AI bias:** `invest`, `ally`, `petition`.

### The Rim: House Raa and the Moon Lords
The moons of Jupiter and Saturn, governed by Moon Lords and led by **Romulus au Raa** from **Io**. Traditional, honor-bound, proud and distant. They see the Core as decadent.
- **Wants:** autonomy, their traditions, to be left alone.
- **AI bias:** `invest`, `petition`. Turns `martial` if Luna overreaches.

### The Sons of Ares
A resistance network led by the masked **Ares**, with Red leadership on Mars (**Dancer**, **Harmony**) and allies across the Colors: Violet **Mickey** the Carver, Pinks **Evey** and **Matteo**, and others. Cells are isolated from each other.
- **Wants:** to break the Lie and destroy the Society from within. The long plan is to plant a Carved Red among the Golds.
- **Secret:** **Ares is Fitchner au Barca**, a Gold and the Proctor of House Mars at the Institute. His son is **Sevro au Barca**.
- **AI actions:** `recruit`, `sabotage`, `riot`, `infiltrate` (Carve an agent), `reveal` (broadcast the Lie).

---

## 5. Locations  [SIM]

Population is in thousands, by Color. Unrest, oppression and resentment are 0–100. All of these are tuning values.

| Location | Controller | Population (k) | Unrest | Oppr. | Resent. | He-3 / season | Garrison |
|---|---|---|---|---|---|---|---|
| **Lykos** (mines, Mars) | Augustus | red 900, gray 5, copper 2 | 40 | 60 | 55 | 100 | 15 |
| **Yorkton** (Mars surface) | Bellona *(sim)* | brown 120, red 40, orange 40, gray 20, pink 10, violet 5, gold 1 | 30 | 40 | 30 | 0 | 15 |
| **Agea** (Martian capital) | Augustus | brown 300, gray 60, copper 40, silver 15, yellow 15, gold 5 | 15 | 45 | 20 | 0 | 35 |
| **The Institute** (Martian highlands) | Sovereign (via Proctors) | gold 0.4, gray 1, obsidian 0.2 | 5 | 30 | 5 | 0 | 10 |
| **Phobos** (Martian moon, docks) | Sovereign | orange 60, blue 30, brown 40, gray 15, silver 5 | 25 | 35 | 20 | 0 | 10 |
| **Luna / Hyperion** | Sovereign | brown 1500, gray 200, copper 150, silver 80, white 30, gold 25 | 15 | 50 | 20 | 0 | 50 |
| **Earth** | Sovereign | (all Colors) 9000 *(abstracted)* | 25 | 40 | 30 | 0 | 40 |
| **The Rim** (Io and the moons) | Rim | (all Colors) 2000 *(abstracted)* | 15 | 35 | 15 | 0 | 45 |

Starting **quota: 100 units/season**. Lykos alone barely meets it, so any disruption causes a shortfall.

### Lykos
A mining colony deep beneath Mars. Clans (**Lambda**, **Gamma**, **Omega** and more) live by sector, and **Helldivers** like Darrow drill the most dangerous seams. **Gamma** wins the Laurel every time. Gray guards and Copper administrators run it. Public hangings for dissent. Songs are banned, especially the forbidden *Song of the Vale*-style mourning songs *(verify name)*.
- **Connections:** He-3 → Phobos. Governed by Augustus's administration. The Sons of Ares have cells here (Dancer, Narol).
- **Pressure point:** quota, hangings, and the Lie.

### Yorkton
A city on the Martian surface, and a Sons of Ares operating ground. In the books, Darrow is brought here after his "death" and Carved by Mickey *(verify)*.
- **Connections:** Sons safehouses. Mickey's Carving workshop. Gardens of Pinks.

### Agea
The capital of Mars and seat of the ArchGovernor. Gold court politics on Mars happens here.
- **Connections:** Nero au Augustus's power base. Embassies of the Martian houses. Silver financiers.

### The Institute
In the wild highlands of Mars. Each year Gold youths are sorted into houses named for the gods (**Mars, Minerva, Jupiter, Juno, Apollo, Diana, Ceres, Pluto** and others; officially twelve *(verify full list)*), then fight for dominance under the watch of **Proctors** on **Olympus**. Fitchner au Barca is Proctor of Mars.
- **Connections:** feeds every house's future power. Proctors can be bribed (the Jackal's later schemes). The Sons have their man inside.

### Phobos
Mars's inner moon: docks, shipping and fleet logistics. Helium-3 leaves Mars through orbital ports here *(sim simplification)*.
- **Connections:** chokepoint between Mars's He-3 and Luna. Disruption here is the world's main shortfall trigger.

### Luna / Hyperion
The heart of the Society. Octavia's court, the Senate, the Olympic Knights.
- **Connections:** Sovereign's seat. Every house intrigues here.

### Earth
The old homeworld: populous, conquered, managed. Mostly a background location in v0.1.

### The Rim
Jupiter's and Saturn's moons, ruled from Io by House Raa and the Moon Lords. Distant, self-sufficient, proud.

---

## 6. Starting relations  [SIM]

Values run from −100 to 100 and are symmetric. They're tuning values derived from canon tensions.

|  | Sovereign | Augustus | Bellona | Telemanus | Julii | Rim | Sons |
|---|---|---|---|---|---|---|---|
| **Sovereign** | — | −15 | 20 | 0 | 15 | 10 | −100 |
| **Augustus** | −15 | — | **−80** | **80** | 10 | 0 | −90 |
| **Bellona** | 20 | **−80** | — | −40 | 0 | 5 | −90 |
| **Telemanus** | 0 | **80** | −40 | — | 10 | 10 | −70 |
| **Julii** | 15 | 10 | 0 | 10 | — | 0 | −60 |
| **Rim** | 10 | 0 | 5 | 10 | 0 | — | −50 |
| **Sons** | −100 | −90 | −90 | −70 | −60 | −50 | — |

**Built-in tensions the sim should surface early:**
1. **Augustus ↔ Bellona** is already below the war threshold. Only the Sovereign's arbitration keeps it cold.
2. **Lykos quota pressure** plus hangings → resentment → Sons recruitment.
3. **The Jackal**: a hidden-ambition NPC who may scheme against his own father (see §8).
4. **Luna ↔ Augustus** mistrust: Octavia acts if Nero grows too strong.
5. **The Rim** stays quiet unless the Sovereign raises demands or attacks.

---

## 7. Key characters  [SIM]

The start-of-book cast. Worldgen fills the rest (clan members, officers, cohort members) using canon naming patterns.

| Name | Color | Age (737) | Faction | Location | Traits | Role / hook |
|---|---|---|---|---|---|---|
| **Darrow** of Lykos | Red | 16 | — | Lykos | brave, proud, gifted | Lambda Helldiver. In the books, the Sons' chosen. In the sim, his fate depends on the seed |
| **Eo** of Lykos | Red | 16 | — | Lykos | idealistic, defiant | Darrow's wife; dreams of freedom. Her fate is a major branch |
| **Narol** | Red | ~40s *(verify)* | Sons | Lykos | bitter, brave | Darrow's uncle |
| **Kieran** | Red | ~18 *(verify)* | — | Lykos | loyal | Darrow's brother |
| **Deanna** | Red | ~30s *(verify)* | — | Lykos | stoic | Darrow's mother |
| **Dio** | Red | ~14 *(verify)* | — | Lykos | — | Eo's sister |
| **Loran** | Red | ~16 *(verify)* | — | Lykos | cheerful | Darrow's cousin |
| **Dancer** | Red | ~40s | Sons | Yorkton | patient, cunning | Sons of Ares lieutenant on Mars |
| **Harmony** | Red | ~30s | Sons | Yorkton | ruthless, zealous | Sons militant |
| **Mickey** | Violet | ~30s | Sons (paid) | Yorkton | brilliant, mercenary | Carver |
| **Evey** | Pink | — | Sons | Yorkton | kind | Mickey's companion |
| **Matteo** | Pink | — | Sons | Yorkton | refined, patient | Teaches Gold manners to a Carved agent |
| **"Ares"** / Fitchner au Barca | Gold | ~40s | Sons (secret) | The Institute | cunning, irreverent | Proctor of House Mars |
| **Sevro au Barca** | Gold | ~16 | — | The Institute | feral, loyal | Fitchner's son; House Mars |
| **Octavia au Lune** | Gold | ~60s *(verify)* | Sovereign | Luna | cunning, cold | Sovereign |
| **Lysander au Lune** | Gold | child | Sovereign | Luna | curious | Octavia's grandson and heir |
| **Magnus au Grimmus** | Gold | — | Sovereign | Luna | ruthless, loyal | The Ash Lord, Arch Imperator |
| **Aja au Grimmus** | Gold | — | Sovereign | Luna | lethal, loyal | Protean Knight, Octavia's blade |
| **Lorn au Arcos** | Gold | old | — (retired) | Mars *(verify)* | honorable, weary | The legendary Rage Knight |
| **Nero au Augustus** | Gold | ~60 | Augustus | Agea | proud, ruthless | ArchGovernor of Mars |
| **Adrius au Augustus** ("the Jackal") | Gold | ~17 | Augustus | The Institute | sociopathic, brilliant | Hidden ambition: supplant his father |
| **Virginia au Augustus** ("Mustang") | Gold | ~17 | Augustus | The Institute | clever, compassionate | House Minerva at the Institute |
| **Tiberius au Bellona** | Gold | — | Bellona | Yorkton *(sim)* | proud, vengeful | Head of House Bellona |
| **Karnus au Bellona** | Gold | ~20s | Bellona | Mars | brutal | Eldest Bellona son |
| **Cassius au Bellona** | Gold | ~17 | Bellona | The Institute | charming, proud | House Mars |
| **Julian au Bellona** | Gold | ~17 | Bellona | The Institute | gentle | Cassius's brother |
| **Kavax au Telemanus** | Gold | ~50s | Telemanus | Agea | jovial, loyal | Augustus's sworn ally |
| **Pax au Telemanus** | Gold | ~17 | Telemanus | The Institute | huge, loyal | House Mars |
| **Victra au Julii** | Gold | ~20 | Julii | Agea | fierce, proud | Julii daughter |
| **Antonia au Severus-Julii** | Gold | ~17 | Julii | The Institute | cruel, cunning | House Mars |
| **Roque au Fabii** | Gold | ~17 | — | The Institute | poetic, loyal | House Mars |
| **Tactus au Rath** | Gold | ~17 | — | The Institute | reckless | House Mars |
| **Romulus au Raa** | Gold | ~40s | Rim | The Rim | honorable, proud | Moon Lord of Io |
| **Regulus ag Sun** ("Quicksilver") | Silver | ~50s | — | Luna *(verify)* | greedy, pragmatic | Richest man in the Society |

Ages marked ~ are estimates. Many minor ages aren't stated in canon, so treat them as tuning values.

---

## 8. Secrets

These are hidden truths the sim can reveal as world events. Each reveal moves big numbers.

| Secret | Who knows | If revealed |
|---|---|---|
| **The Lie of Mars**: the surface is terraformed and inhabited | All high Colors; the Sons | Red resentment +40 across all mines, Sons power jumps. **The world's biggest lever** |
| **Ares is Fitchner au Barca** | Fitchner; a few Sons leaders | Sons decapitated or galvanized. Institute scandal. Barca destroyed |
| **The Jackal's ambition** to rule Mars himself | Adrius only | Augustus internal crisis; possible patricide branch |
| **The Sons' plan to Carve a Red into Gold** | Ares, Dancer, Mickey | Society-wide paranoia; crackdowns on lowColors |
| **Proctors can be bought** | Proctors, the Jackal (later) | Institute legitimacy drops; houses' heirs at risk |
| **The Laurel is rigged** for Gamma | Lykos administrators | Lykos clan infighting, or clans uniting against the administration |

**Grievance drivers per Color** (for the society system):
- **Red:** quota, hangings, the Lie.
- **Pink:** the Gardens, abuse.
- **Brown:** invisibility, punishment.
- **Obsidian:** enslavement, but they believe Golds are gods, so their unrest stays low until that belief breaks.
- **Gray:** being spent in Gold wars.
- **Orange / Blue / Green:** tariffs and licensing, weaker grievances.
- **Silver:** taxation and Gold arbitrariness.
- **Copper:** blame for every failure.

---

## 9. How it all connects: cause chains

These are test cases for the sim's causality system (ARCHITECTURE §7.6).

1. **The He-3 chain:** quota ↑ → Lykos shortfall → hangings/crackdown → resentment ↑ → Sons recruit → sabotage at Phobos → shortfall again.
2. **The feud chain:** Augustus–Bellona relation falls → a duel, assassination or open war on Mars → Mars unrest → Sovereign intervenes (punishes or picks a side) → Luna–Mars relations shift.
3. **The Jackal chain:** Adrius schemes → Nero weakened or killed → Augustus leadership changes → Telemanus loyalty tested → Mars power vacuum.
4. **The infiltration chain:** the Sons Carve an agent → the agent enters the Institute → a house rises with a hidden Red inside → exposure or rebellion later.
5. **The truth chain:** the Sons `reveal` the Lie → Martian mines revolt → Augustus commits legions → Bellona or Luna moves on a weakened Augustus.
6. **The Rim chain:** the Sovereign overreaches (taxes, knights) → Rim–Sovereign relations fall → the Rim drifts to independence.

---

## 10. Divergence & the game layer

- From turn 1 the sim **does not follow the books**. Eo may live. Darrow may die in a mine collapse. Augustus may fall to Bellona. That's the point: a living alternate-history engine.
- **Canon pressure (optional, later):** a setting that nudges canonical beats (Eo's defiance, the Sons choosing Darrow) to happen more often, for "near-canon" runs.
- **Game layer (later):** the player could be **Darrow himself** or an original Red. **Carving** replaces the old "Reshaping" idea, and the Exposure mechanic models passing as a Gold.

---

## 11. Open questions for you

1. **Verify list:** go through the *(verify)* items. Do you want me to research each one, or will you fix them from the books?
2. **Faction set:** Sovereign, Augustus, Bellona, Telemanus, Julii, Rim, Sons. Add others (Arcos, Grimmus, Barca, the Silvers as a bloc)?
3. **Yorkton's controller:** canon doesn't give Bellona a Martian city here. Pick a different place for Bellona's base?
4. **Canon pressure:** do you want "near-canon" runs as an option, or full divergence only?
