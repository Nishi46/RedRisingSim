# Red Rising Sim — World Bible (canon, draft v2)

> **Personal, non-commercial fan project** based on Pierce Brown's *Red Rising* saga. All characters, places and terms belong to their author. Don't publish or distribute this project.
>
> **Start point: the opening of *Red Rising*, ~737 PCE.** The Society is at its peak and nothing has broken yet. From turn 1 the simulation diverges from the books, so each seed is an alternate history.
>
> **Canon confidence:** facts are written from the books and fan-wiki summaries. The Phase 0 check (Dec 2026) couldn't load the fan wiki (it blocks automated reads), so it relied on search-result excerpts, TV Tropes, Wikipedia, plot summaries and Goodreads; nothing was checked line by line against the books. Items marked *(verify)* are ones I'm unsure of. Fix them against the books or the [Red Rising Wiki](https://red-rising.fandom.com/wiki/Color) as you go. Sections marked **[SIM]** become data in `src/content/`. Numbers in those sections are *simulation tuning*, not canon.
>
> Related: [VISION.md](VISION.md) · [ARCHITECTURE.md](ARCHITECTURE.md)

---

## 1. The Society at a glance

Roughly seven centuries ago, Gold-led humanity **conquered** Earth and built **the Society**: a rigid hierarchy of fourteen genetically engineered **Colors**, each bred and marked for its function. **Golds** rule. **Reds** mine. Everyone in between knows their place.

The Society is ruled from **Luna** by the **Sovereign**, **Octavia au Lune**, through the Senate and the great houses. **Mars** is the engine of expansion. Beneath its surface, Red clans mine **helium-3**, believing they are pioneers who are making an uninhabitable Mars livable for the rest of humanity. That's **the Lie**: Mars was terraformed generations ago, and its surface is full of cities, while Reds stay slaves in the dark.

Everything connects through helium-3. Reds mine it, the Grays and Coppers who run the mines extract quota, it's shipped off Mars, it fuels the Society's fleets and terraforming, and the Golds fight over who controls the flow. The **Sons of Ares** want to break the chain.

**Calendar:** PCE, the *Post-Conquering Era*, counted from the Conquering. Sources place the opening of book one in 736 or 737 PCE; the sim starts in **737 PCE** (a sim choice; derive every age from it). Turns are seasons.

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
| **The Conquering** (over 700 years ago) | Golds overthrow Earth's old order and found the Society. | The Golds' founding myth: the strong rule by right. Year 0 of the PCE (Post-Conquering Era) calendar, so 737 PCE is ~737 years later. |
| **Colorization** | Humanity is engineered into Colors, each bound to a function, marked with **sigils** (implanted in the wrists, shown on the back of each hand) and by distinctive physical traits. | The legal and biological basis of everything. Color is identity, law and destiny. |
| **The Iron Rain** tradition | Legions drop from orbit in mass assault: the Society's signature way of war. | The ultimate show of Gold military power. Every Gold dreams of leading one. |
| **The Lie of Mars** | Reds are kept underground for generations, told Mars's surface is deadly and that their sacrifice is building humanity's future. | **The world's biggest secret and lever.** |
| **The Laurel** | Each quarter, Lykos's 24 clans (named for Greek letters) compete for the Laurel, the reward for the clan that mines most. It always goes to **Gamma**; clans that miss quota (e.g. **Mu**, **Chi**) get reduced rations. | Keeps clans divided against each other instead of united against their masters. |
| **The Institute** | Gold youths of the highest families are tested at the Institute (Mars has its own) in brutal war-games between houses named for the gods. Survivors are **Peerless Scarred**. | The gateway to Gold power and command. |
| **The Rim's autonomy** | The moons of Jupiter and Saturn, the **Rim**, are ruled by **Moon Lords** (sitting as the Moon Council) with old-fashioned traditions, loyal to Luna in name. In **701 PCE**, when Octavia took the throne, Saturn's moons rebelled and **Magnus au Grimmus burned Rhea**. | A faultline: a distant, proud power that tolerates the Core. |
| **The Bellona–Augustus feud** | A long blood feud between the two great Martian houses. In **676 PCE** ArchGovernor Cylus sided with Bellona, sacked Agea and killed all of House Augustus except seven-year-old **Nero** *(verify; wiki snippet only)*. The feud turned personal when **Karnus au Bellona** killed Nero's firstborn, **Claudius au Augustus**, in a duel over a woman. | Mars's central political tension, which spills into the Institute and the Senate. |
| **Ares** | Founded in **722 PCE** after the Board of Quality Control executed Bryn of Cryssos, a Red woman. Ares is the terrorist figure behind the **Sons of Ares**, a Red-led resistance with agents across the Colors. Bombings across the Society are blamed on them. | The Society's bogeyman. Most Golds think the Sons are a nuisance; the Sons are planning something bigger. |
| **737 PCE: now** | Lykos is under quota pressure. Darrow, a sixteen-year-old Helldiver of Clan **Lambda**, married **Eo** six months ago; she believes in a free Mars. His father, **Dale**, was hanged years ago for dancing the forbidden Reaping Dance. The Gold heirs of the **542nd class** enter the Mars Institute in **March 738**, a few seasons in. | **The sim begins here.** |

---

## 3. The fourteen Colors

Order is highest → lowest as fan guides list it. Only Gold at the top and Red at the bottom are firm; the order *within* each tier isn't canon (guides even swap Pink and Obsidian). The tiers are **highColors** (Gold, Silver, White, Copper), **midColors** (Blue, Yellow, Green, Violet, Orange, Gray) and **lowColors** (Brown, Pink, Obsidian, Red). The terms highColor/lowColor are from the books; the tier membership is fan-consistent. Population share is a **[SIM] estimate**, not canon.

**Name particles:** Gold *au*, Silver *ag*, Copper *cu* (Timony cu Podginus), Blue *xe* (Colloway xe Char). Reds, Pinks and Obsidians use none. Others are unknown, so filler names for them get no particle.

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
| **Pink** | Pleasure slaves, companions | Raised in **Gardens** *(verify; unsourced, doesn't affect sim data)*. Trained in etiquette, which makes them invaluable to the Sons for teaching a Carved Red how to pass | 3% |
| **Obsidian** | Warrior-slaves | Huge, bred for war, kept in polar enclaves where they're taught Golds are gods | 2% |
| **Red** | Miners, manual labor | Lowest. Clans, songs, the dance. Short, hard lives. Kept ignorant by the Lie | 50% |

**lowColors** are Red, Pink, Brown and Obsidian: the fewest rights and the most resentment. **Grievance → unrest** drivers per Color are listed in §8.

---

## 4. The powers  [SIM]

Temperament maps each power to the faction-AI weights (martial / mercantile / pious / cunning; "pious" here means *traditionalist*). Starting numbers are tuning values. **Military** is the faction's *reserve* (field armies and fleets). Its total strength at worldgen is that reserve plus the garrisons of the locations it controls (§5).

| Faction | Kind | Temperament | Power | Wealth | Military | Controls |
|---|---|---|---|---|---|---|
| **The Sovereign (House Lune)** | throne | cunning | 75 | 500 | 40 | Luna, Phobos |
| **House Augustus** | house | cunning | 65 | 300 | 40 | Agea, Lykos, Yorkton (as ArchGovernor of Mars) |
| **House Bellona** | house | martial | 55 | 220 | 45 | Olympia (its own city; estate **Eagle Rest**; per wiki, and kept as a sim choice either way) |
| **House Telemanus** | house | martial | 35 | 120 | 30 | — (close client and ally of Augustus; ancestral home Zephyria *(verify)*) |
| **House Julii** | house | mercantile | 40 | 350 | 15 | — (wealth, Julii Industries and a private fleet; no canon seat) |
| **The Rim (House Raa & the Moon Lords)** | house | pious (traditionalist) | 50 | 250 | 45 | The Rim |
| **The Sons of Ares** | rebellion | cunning | 5 | 30 | 6 | none (cells in Lykos, Yorkton, and Gold society) |
| *Earth* | — | — | — | — | — | location ruled by the Sovereign; no separate faction in v0.1 |

### The Sovereign: Octavia au Lune
Rules the Society from **Hyperion** on **Luna**, and has done since **701 PCE**. A brilliant, cold political operator who balances the great houses against each other and keeps the Core above the planets. Her grandson **Lysander au Lune** is a child at court. Her instruments include the **Olympic Knights** (twelve elite Gold knights sworn to the Sovereign, each named for a quality: Rage, Storm, Protean…), the **Board of Quality Control** (enforces Gold genetic policy, tests infants, runs the Institute entrance exam, keeps Reds divided; its execution of Fitchner's Red wife Bryn created the Sons of Ares), the Senate, and the Society's fleets. **House Grimmus** is her military arm.
- **Wants:** stability, the flow of helium-3, no single house becoming strong enough to threaten Luna (Augustus least of all).
- **Connections:** distrusts Nero au Augustus's ambitions on Mars. Counts on the **Ash Lord, Magnus au Grimmus** and his daughter **Aja au Grimmus**, the Protean Knight, as her blades. Manages the Rim with care.
- **Sim actions:** `raiseQuota`, `arbitrate`, `punishHouse`, `crackdown`, `sendKnights`.

### House Augustus: ArchGovernor of Mars
**Nero au Augustus** governs Mars from **Agea**. Proud, ruthless and calculating, he values strength and loyalty in that order. His children:
- **Claudius**, the firstborn, is dead: killed in a duel by Karnus au Bellona.
- **Adrius au Augustus, "the Jackal"**, and **Virginia au Augustus, "Mustang"**, are twins, raised apart after Claudius's death to guard against assassination. Both enter the Institute with the 542nd class in 738: Adrius in **House Pluto**, Virginia in **House Minerva**.
  - Adrius: brilliant, sociopathic, despised by his father, and planning.
  - Virginia: clever and compassionate, distant from her father, fostered by Kavax au Telemanus.
- **Wants:** Mars as his power base, more independence from Luna, and the destruction of House Bellona.
- **Connections:** blood feud with **Bellona**. **Telemanus** is his closest ally. Octavia watches him. He's responsible for Lykos's quota as ArchGovernor.
- **AI bias:** `scheme`, `invest`, `ally`.

### House Bellona
One of the two strongest Gold families on Mars, early settlers who founded the city of **Olympia** and built the estate of **Eagle Rest**. Led by **Tiberius au Bellona**, Imperator of the Martian Sixth Fleet. His sons (by his wife Julia) are **Karnus**, the eldest, already Peerless Scarred and the killer of Claudius au Augustus, and the twins **Cassius** and **Julian**, who enter House Mars with the 542nd class.
- **Wants:** to overthrow Augustus's position on Mars and avenge the feud's old wounds.
- **Connections:** blood feud with **Augustus**. Favored by the Sovereign as a counterweight to Nero.
- **AI bias:** `attack`, `invest`, `petition`.

### House Telemanus
**Kavax au Telemanus**, huge and good-natured, leads a house famous for loyalty and size. His son **Pax au Telemanus** enters the Institute in House **Minerva**. A close client and ally of **Augustus**: Kavax is Nero's friend and fostered Virginia. Canon never calls the bond formal fealty.
- **AI bias:** follows Augustus. `ally` (Augustus) dominates; attacks only alongside him.

### House Julii
A rich Martian house. Canon doesn't confirm its head at book start; the sim uses **Agrippina au Julii**, the matriarch in later books *(sim choice)*. Her daughters are **Victra au Julii** (the elder, already past the Institute) and Victra's younger half-sister **Antonia au Severus-Julii** (father of House Severus), who enters House Mars with the 542nd class. The house is deeply wealthy and deeply divided.
- **AI bias:** `invest`, `ally`, `petition`.

### The Rim: House Raa and the Moon Lords
The moons of Jupiter and Saturn, governed by the Moon Lords and led by **Romulus au Raa**, the 23rd **ArchGovernor of Io** in 737 (wife Dido; children Seraphina, Diomedes, Marius). His later title, Sovereign of the Rim, and the breakaway Rim Dominion don't exist yet. Traditional, honor-bound, proud and distant. They see the Core as decadent.
- **Wants:** autonomy, their traditions, to be left alone.
- **AI bias:** `invest`, `petition`. Turns `martial` if Luna overreaches.

### The Sons of Ares
A resistance network led by the masked **Ares**, with Red leadership on Mars (**Dancer O'Faran**, **Harmony**) and allies across the Colors: Violet **Mickey** the Carver, Pinks **Evey** and **Matteo**, and others. Its money comes secretly from **Regulus ag Sun (Quicksilver)**, Matteo's husband. Cells are isolated from each other. In Lykos, **Narol** works with the Sons but isn't yet a sworn member.
- **Wants:** to break the Lie and destroy the Society from within. The long plan is to plant a Carved Red among the Golds.
- **Secret:** **Ares is Fitchner au Barca**, a Gold and the Proctor of House Mars at the Institute. He founded the Sons in 722 PCE after his Red wife, **Bryn of Cryssos**, was executed. Their son **Sevro au Barca** is secretly half-Red.
- **AI actions:** `recruit`, `sabotage`, `riot`, `infiltrate` (Carve an agent), `reveal` (broadcast the Lie).

---

## 5. Locations  [SIM]

Population is in thousands, by Color. Unrest, oppression and resentment are 0–100. All of these are tuning values.

| Location | Controller | Population (k) | Unrest | Oppr. | Resent. | He-3 / season | Garrison |
|---|---|---|---|---|---|---|---|
| **Lykos** (mines, Mars) | Augustus | red 900, gray 5, copper 2 | 40 | 60 | 55 | 120 | 15 |
| **Yorkton** (Mars surface) | Augustus | brown 120, red 40, orange 40, gray 20, pink 10, violet 5, gold 1 | 30 | 40 | 30 | 0 | 15 |
| **Agea** (Martian capital) | Augustus | brown 300, gray 60, copper 40, silver 15, yellow 15, gold 5 | 15 | 45 | 20 | 0 | 35 |
| **Olympia** (Bellona's city, Mars) | Bellona | brown 150, gray 30, copper 15, silver 5, yellow 5, gold 3 | 10 | 45 | 15 | 0 | 30 |
| **The Institute** (Martian highlands) | Sovereign (via Proctors) | gold 0.4, gray 1, obsidian 0.2 | 5 | 30 | 5 | 0 | 10 |
| **Phobos** (Martian moon, docks) | Sovereign | orange 60, blue 30, brown 40, gray 15, silver 5 | 25 | 35 | 20 | 0 | 10 |
| **Luna / Hyperion** | Sovereign | brown 1500, gray 200, copper 150, silver 80, white 30, gold 25 | 15 | 50 | 20 | 0 | 50 |
| **Earth** | Sovereign | (all Colors) 9000 *(abstracted)* | 25 | 40 | 30 | 0 | 40 |
| **The Rim** (Io and the moons) | Rim | (all Colors) 2000 *(abstracted)* | 15 | 35 | 15 | 0 | 45 |
| **Cydonia** (Bellona's mines, Mars) *(sim)* | Bellona | red 420, gray 4, copper 1 | 20 | 40 | 25 | 30 | 20 |
| **Elysium** (Telemanus estates, Mars) *(sim)* | Telemanus | brown 90, red 30, gray 12, green 10, pink 4, gold 1 | 12 | 30 | 10 | 0 | 20 |
| **Hellas** (Julii's trade city, Mars) *(sim)* | Julii | brown 110, copper 25, silver 15, gray 15, yellow 5, gold 2 | 15 | 35 | 12 | 0 | 18 |

Starting **quota: 110 units/season**. Lykos and Cydonia together meet it only while both stay calm and Cydonia's road is open, so unrest, a blockade, a disruption at Phobos or a raised quota soon causes a shortfall.

The three places marked *(sim)* are sim choices, not canon (Phase 6, the grown map): canon doesn't say where Bellona mines or where Telemanus and Julii hold land, so they're named for real Martian regions. They give every Martian house land, put a second He-3 mine on a road through Agea (so a blockade can bite), and give each Martian house a rival one lane away. Lanes: Cydonia–Olympia, Elysium–Yorkton, Elysium–Agea, Hellas–Olympia, Hellas–Agea.

### Lykos
A mining colony deep beneath Mars. Its 24 clans, named for Greek letters (**Lambda**, **Gamma**, **Mu**, **Chi** are named in the book; others such as Omega and Upsilon are fan-listed), live by sector, and **Helldivers** like Darrow drill the most dangerous seams. **Gamma** wins the Laurel every time. The Mine Magistrate **Podginus** (a Copper *(verify Color)*) runs it day to day with a Gray garrison. The chain of command runs from Mine Magistrate to city Governor to the ArchGovernor of Mars, Nero au Augustus. Public hangings for dissent. Songs are banned, above all **the forbidden song** (the fan wiki calls it the *Reaping Song*), which Eo sings before she's hanged. The holo audience later calls Eo *Persephone*; that's her nickname, not the song's name. The Vale is the Red afterlife in their songs and lore.
- **Connections:** He-3 → Phobos. Governed by Augustus's administration. The Sons have a contact here in Narol, Darrow's uncle.
- **Pressure point:** quota, hangings, and the Lie.

### Yorkton
A city on the Martian surface (canon doesn't say where), governed under the ArchGovernor, and the Sons of Ares' underground hub. After his faked hanging, Harmony and Dancer bring Darrow here, and Mickey Carves him in his black-market workshop in the lowColor **Bazaar** district *(verify district)*.
- **Connections:** Sons safehouses. Mickey's Carving workshop. Gardens of Pinks.

### Olympia
House Bellona's city on Mars, founded by the house, with its estate **Eagle Rest**. Canon doesn't say where on Mars it is.
- **Connections:** Bellona's power base and the obvious target if the feud turns to open war.

### Agea
The capital of Mars and seat of House Augustus; the government runs from the **Citadel**. Gold court politics on Mars happens here.
- **Connections:** Nero au Augustus's power base. Embassies of the Martian houses. Silver financiers.

### The Institute
In a terraformed valley of **Valles Marineris**, about 80 km east of Agea *(verify)*, with a castle for each house. Each year Gold youths are sorted into houses named for the gods. The book says there are **twelve** but names **thirteen**: Apollo, Bacchus, Ceres, Diana, Juno, Jupiter, Mars, Mercury, Minerva, Neptune, Pluto, Venus, Vulcan. The sim models the twelve-house structure and treats the thirteenth as an unresolved canon wrinkle. Mars has its own Institute; other Institutes exist for other worlds' Golds. Students then fight for dominance under the watch of **Proctors** on **Olympus**, a floating artificial mountain (not Olympus Mons). Fitchner au Barca is Proctor of Mars.
- **Connections:** feeds every house's future power. Proctors can be bribed (the Jackal's later schemes). The Sons have their man inside.

### Phobos
Mars's inner moon, home to the "main docks and refineries of Phobos". Quicksilver's Sun Industries operates here *(verify; inferred from* Morning Star*)*. Canon doesn't spell out the He-3 export route; the sim assumes it leaves Mars through Phobos *(sim simplification)*.
- **Connections:** chokepoint between Mars's He-3 and Luna. Disruption here is the world's main shortfall trigger.

### Luna / Hyperion
The heart of the Society. Hyperion is Luna's capital, on the south shore of the Sea of Serenity, with government and military run from the **Citadel of Light**. Octavia's court, the Senate, the Olympic Knights.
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
| **Eo** of Lykos | Red | ~16 | — | Lykos | idealistic, defiant | Darrow's wife of six months; dreams of freedom, and is secretly pregnant (only Dio knows). Her fate is a major branch |
| **Narol** | Red | 35 | — (works with the Sons) | Lykos | bitter, brave | Darrow's paternal uncle; taught him the forbidden dances |
| **Kieran** | Red | ~19 | — | Lykos | loyal | Darrow's older brother; married, with children |
| **Leanna** | Red | ~18 | — | Lykos | — | Darrow's sister (birth order unconfirmed) |
| **Deanna** | Red | ~35 | — | Lykos | stoic | Darrow's mother; widow of Dale |
| **Dio** | Red | ~14 | — | Lykos | — | Eo's younger sister |
| **Loran** | Red | ~16 | — | Lykos | cheerful | Darrow's cousin, Narol's son |
| **Timony cu Podginus** *(verify first name)* | Copper | ~50 | Augustus | Lykos | greedy, petty | Mine Magistrate of Lykos |
| **Dan "the Ugly"** | Gray | ~40 | Augustus | Lykos | cruel | Captain of Lykos's Gray garrison |
| **Dancer** (Dancer O'Faran) | Red | ~40s | Sons | Yorkton | patient, cunning | Sons of Ares leader on Mars |
| **Harmony** | Red | ~30s | Sons | Yorkton | ruthless, zealous | Sons militant; half her face is scarred |
| **Mickey** | Violet | ~30s | Sons (paid) | Yorkton | brilliant, mercenary | Carver; black-market workshop in the Bazaar |
| **Evey** | Pink | ~20s | Sons | Yorkton | kind | Carved with wings; dances at Mickey's club |
| **Matteo** | Pink | ~30s | Sons | Yorkton | refined, patient | Teaches Gold manners to a Carved agent; Quicksilver's husband |
| **"Ares"** / Fitchner au Barca | Gold | ~40s | Sons (secret) | The Institute | cunning, irreverent | Proctor of House Mars; founded the Sons in 722 PCE |
| **Sevro au Barca** | Gold | ~16 | — | The Institute *(sim)* | feral, loyal | Fitchner's son, secretly half-Red; House Mars, 542nd class |
| **Octavia au Lune** | Gold | ~70s | Sovereign | Luna | cunning, cold | Sovereign since 701 PCE, when she deposed her father Ovidius |
| **Lysander au Lune** | Gold | ~6 | Sovereign | Luna | curious | Octavia's grandson and heir |
| **Magnus au Grimmus** | Gold | ~97 | Sovereign | Luna | ruthless, loyal | The Ash Lord, ArchImperator; burned Rhea in 701 |
| **Aja au Grimmus** | Gold | ~40s | Sovereign | Luna | lethal, loyal | Protean Knight, Octavia's Dux; trained by Lorn |
| **Lorn au Arcos** | Gold | ~90 | — (retired) | Agea *(sim; residence unconfirmed)* | honorable, weary | Former Rage Knight; a Drafter for House Mars in 737 |
| **Nero au Augustus** | Gold | 68 | Augustus | Agea | proud, ruthless | ArchGovernor of Mars; sole survivor of the 676 sack of Agea |
| **Adrius au Augustus** ("the Jackal") | Gold | ~16 | Augustus | Agea | sociopathic, brilliant | Mustang's twin; House Pluto, 542nd class. Hidden ambition: supplant his father |
| **Virginia au Augustus** ("Mustang") | Gold | ~16 | Augustus | Agea | clever, compassionate | Adrius's twin; House Minerva, 542nd class |
| **Tiberius au Bellona** | Gold | ~60s | Bellona | Olympia | proud, vengeful | Head of House Bellona; Imperator of the Sixth Fleet |
| **Karnus au Bellona** | Gold | ~20s | Bellona | Olympia | brutal | Eldest son; Peerless Scarred; killed Claudius au Augustus |
| **Cassius au Bellona** | Gold | ~16 | Bellona | Olympia | charming, proud | Julian's twin; House Mars, 542nd class |
| **Julian au Bellona** | Gold | ~16 | Bellona | Olympia | gentle | Cassius's twin; House Mars, 542nd class |
| **Kavax au Telemanus** | Gold | ~50s | Telemanus | Agea | jovial, loyal | Head of House Telemanus; Nero's friend; fostered Mustang |
| **Pax au Telemanus** | Gold | ~16 | Telemanus | Agea | huge, loyal | House Minerva, 542nd class |
| **Agrippina au Julii** | Gold | ~50s | Julii | Agea | cunning, proud | Head of House Julii *(sim choice)* |
| **Victra au Julii** | Gold | ~20 | Julii | Agea | fierce, proud | Agrippina's elder daughter |
| **Antonia au Severus-Julii** | Gold | ~16 | Julii | Agea | cruel, cunning | Victra's younger half-sister; House Mars, 542nd class |
| **Roque au Fabii** | Gold | ~16 | — | Agea | poetic, loyal | House Mars, 542nd class |
| **Tactus au Rath** | Gold | ~16 | — | Agea | reckless | House Mars, 542nd class *(verify)* |
| **Titus** | Gold (Carved Red) | ~16 | Sons (secret) | Agea | brutal, vengeful | A Carved Red entering House Mars, 542nd class: Ares's other infiltrator *(verify Sons link)* |
| **Romulus au Raa** | Gold | ~40s | Rim | The Rim | honorable, proud | 23rd ArchGovernor of Io |
| **Regulus ag Sun** ("Quicksilver") | Silver | ~50s | — (secretly funds the Sons) | Phobos | greedy, pragmatic | Richest man in the Society; Sun Industries and the Phobos He-3 refineries |

Only Darrow's age (16), Narol's (35) and Magnus's (born ~640) come from sources; Nero's 68 is derived from the 676 sack. Every other age is a **tuning estimate**. The 542nd-class teens start at their family seats and move to the Institute in March 738. Locations marked *(sim)* are sim choices where canon is silent.

---

## 8. Secrets

These are hidden truths the sim can reveal as world events. Each reveal moves big numbers.

| Secret | Who knows | If revealed |
|---|---|---|
| **The Lie of Mars**: the surface is terraformed and inhabited | All high Colors; the Sons | Red resentment +40 across all mines, Sons power jumps. **The world's biggest lever** |
| **Ares is Fitchner au Barca** | Fitchner; a few Sons leaders | Sons decapitated or galvanized. Institute scandal. Barca destroyed |
| **The Jackal's ambition** to rule Mars himself | Adrius only | Augustus internal crisis; possible patricide branch |
| **The Sons' plan to Carve a Red into Gold** | Ares, Dancer, Mickey | Society-wide paranoia; crackdowns on lowColors |
| **Sevro is half-Red** | Fitchner | Scandal for Barca; Sevro a target |
| **Quicksilver funds the Sons** | Regulus, Ares | Sun Industries seized; Phobos shipping disrupted; Sons lose money |
| **The Jackal arranged Claudius's death** (he paid Karnus's way into the quarrel) | Adrius, Karnus | Augustus internal crisis; Nero turns on Adrius |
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
- **Canon mode (optional, off by default):** a setting that nudges canonical beats (Eo's defiance, the Sons choosing Darrow) to happen more often, for "near-canon" runs ([CANON_MODE.md](CANON_MODE.md)).
- **Game layer (later):** the player could be **Darrow himself** or an original Red. **Carving** replaces the old "Reshaping" idea, and the Exposure mechanic models passing as a Gold.

---

## 11. Decisions (Phase 0)

1. **Verify list:** checked in Phase 0 against secondary sources (see the note at the top). The *(verify)* markers left either don't affect sim data or sit next to an explicit sim choice.
2. **Faction set:** seven factions: Sovereign, Augustus, Bellona, Telemanus, Julii, the Rim and the Sons of Ares. Arcos, Grimmus, Barca, Fabii and Rath are characters inside them; Quicksilver and the Silvers stay characters for now.
3. **Bellona's base:** Olympia, its canon city (Eagle Rest estate). Yorkton is governed by Augustus as ArchGovernor and is the Sons' underground hub.
4. **Canon pressure:** full divergence for the Living World by default. Near-canon runs are canon mode, a switch on a new world or game ([CANON_MODE.md](CANON_MODE.md)).
5. **The grown map (Phase 6):** three sim places, Cydonia (Bellona's He-3 mine), Elysium (Telemanus) and Hellas (Julii), so trade routes, blockades and campaigns have something to work with. See §5.
