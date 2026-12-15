# STRATA — World Bible (draft v1)

> Draft for review. All names are proposals: change anything. Sections marked **[SIM]** become data in `src/content/` (ticket 0.2). Everything else is lore that guides tone, event writing, and AI temperament.
>
> Related: [VISION.md](VISION.md) · [ARCHITECTURE.md](ARCHITECTURE.md)

---

## 1. The world at a glance

**Vael** is a banded amber gas giant. Its moons have been settled for **312 years**. Humanity here lives inside **the Lattice**, a social order engineered by the colony's founders that splits people into seven **strata**. Each stratum is bred for its role, marked in body and bearing, and bound by law to its work.

At the top sits the **Keystone**, the ruler chosen for life by the great houses and seated on the **Keystone Throne** in the capital, **Hesper**. At the bottom, in tunnels miles under the moon **Kesh**, the **Delve** mines **lumen ore**, the fusion fuel that lights every city, drives every ship and feeds every war.

Everything connects through the ore. The Delve mines it, Tether Station lifts it off Kesh, the houses spend it, and the Keystone taxes it. The Lance enforce the quota, and the Unbound want to cut the chain.

**Dating:** years are counted **AL** (After Landfall). The sim starts in **Spring, 312 AL**. Seasons: *Thaw, High, Ember, Dark*. They're named for Kesh's orbit around Vael, not real weather.

```mermaid
graph LR
  DELVE[The Delve<br/>mines lumen] -->|ore| TETHER[Tether Station<br/>Corvel]
  TETHER -->|ore + tithe| HESPER[Hesper<br/>Keystone Throne]
  TETHER -->|ore| HOUSES[Great Houses]
  HESPER -->|quota| DELVE
  BASTION[The Bastion<br/>Ardane Lances] -->|enforces| DELVE
  CINDER[Cinder<br/>Malvain Quills] -->|administers| DELVE
  PROVING[The Proving<br/>Sethra] -->|trains| CROWN[Crown youth]
  UNBOUND[The Unbound] -.->|cells in| DELVE
  UNBOUND -.->|cells in| CINDER
  UNBOUND -.->|cells in| TETHER
```

---

## 2. History

| Year | Event | Why it still matters in 312 AL |
|---|---|---|
| **0 AL** | **Landfall.** Five arks reach Vael after a 90-year crossing. The colonists find the moons barely habitable. | Founding myth: "the Ascent". Every Crown house claims descent from an ark captain. |
| **3–38** | **The Starving Years.** Crop failures and reactor decay kill about 40% of the colonists. | Its memory is used to justify everything since: "Order or hunger." |
| **22** | **Lumen discovered** deep under Kesh. Only fusion run on lumen can sustain the colony. | Kesh becomes the hinge of civilization. |
| **41** | **The Ordinance of Strata.** The Architect Council, the founders' geneticists, splits the survivors into seven engineered strata, each optimized for a role. The Architects make themselves the first Crown. | The legal and biological basis of the Lattice. The Ordinance text is sacred to House Sethra. |
| **44** | **The Pioneer Covenant.** The first Delve are told the surface of Kesh is lethal and that their labor is "building the world for their grandchildren". | **The great lie.** Kesh's surface has been habitable (domed) for 250 years. Most Delve still believe the Covenant. |
| **60–115** | **The Gilded Peace.** Moons terraformed and cities raised. **The Proving** is founded at year 71 so that Crown children must earn rank through trials, "lest the Crown grow soft". | The Proving is still the gateway to Crown power, and it's the one place where a low-born impostor could rise. |
| **118** | **The Kitchen War.** The Hearth rise across Hesper's great households, poisoning masters and seizing a district for 40 days. It's crushed by the Lance. | The **Quill Census** and the **Pacification Codes** follow: identity tracking, curfew, collective punishment. The Hearth remember it in songs that are still banned. |
| **150** | **Nine houses chartered** from the founding lines. | Old house names survive as minor families and vassals. |
| **171–205** | **The Narrowing.** Thirty years of house wars: nine houses become four. House Ardane breaks two rivals by force; House Malvain absorbs two by marriage and blackmail. | Every great house holds grudges from the Narrowing. Ardane and Malvain mistrust each other most. |
| **206** | **Treaty of the Spire.** To end the wars, the houses create the **Keystone**: one ruler, chosen by a **Conclave** of the great houses, who gives up their house name on taking the Throne. | Succession is the empire's weakest joint. The current Keystone is old. |
| **240** | **The Tether is completed**: a skyhook lifting ore from Kesh to orbit. House Corvel builds it and holds its charter. | Corvel's wealth and leverage come from controlling the chokepoint. |
| **271** | **The Silent Shift.** A collapse in Delve shaft 9 kills 912 miners. The Warden seals it rather than dig, because the quota came first. The record is erased. | Survivors and their children seed the first **Unbound** cells. "Remember the Ninth" is their oldest whisper. |
| **284** | **Keystone Orsolya** takes the Throne (born a Sethra). | The Throne leans pious. Oppression rises and the Proving grows harsher. |
| **301–304** | **The Ring War.** Ardane and Corvel fight over Lisse's orbital docks, and the Keystone forces a truce. | The truce is unresolved, relations are poisonous, and the Tether was nearly cut. To pay for the war, **the Keystone doubled the lumen quota.** |
| **309** | **The Cinder Riots**, sparked by quota cuts to Hearth rations in Cinder. Malvain Quills defuse them with arrests and concessions. | They show that Malvain prefers control to bloodshed, and that the Unbound reach the surface. |
| **312** | **Now.** Keystone Orsolya is 81 and failing. The quota is due to rise again. Four houses are positioning for the Conclave. | **The sim begins here.** |

---

## 3. The seven strata

Population share is across all moons. *Told* is the official story each stratum learns. *Grievance* drives unrest in the sim.

### Crown, 0.5%
- **Role:** rule, command, judge. Engineered for height, endurance, longevity (about 140 years) and charisma.
- **Marks:** pale-gold irises, silvered hairline. Natural Crown irises have a faint ring that Shapers have never perfectly copied, which is a weak point for Passing.
- **Culture:** honor, competition, display. Duels settle disputes. The Proving is the rite that decides a young Crown's worth. Families are houses and houses are everything.
- **Told:** "You were made to carry the weight of the world. Fail, and others die."
- **Grievance:** each other. Crown politics is the only arena they care about.

### Lance, 4%
- **Role:** soldiers, enforcers, bodyguards. Engineered for mass, pain tolerance and fast reflexes.
- **Marks:** grey-steel skin undertone, heavy brow, ritual scars counting kills or years served.
- **Culture:** oath-bound to a house or to the Throne. Brotherhood of the *cohort*. They despise cowardice more than cruelty.
- **Told:** "Without you, the Lattice falls to hunger."
- **Grievance:** they're spent like ore in house wars. Ring War veterans are bitter. Some cohorts are loyal to their commander before their house.

### Quill, 6%
- **Role:** administrators, law, records, accounting, intelligence.
- **Marks:** ink-blue nailbeds and lips. Eidetic memory is bred in.
- **Culture:** precision, procedure, rank by examination. They keep the Census, so they know where everyone is. The best spies in the Lattice serve House Malvain.
- **Told:** "Order is a record kept well."
- **Grievance:** they run everything and own nothing. Crown blame them for every failure.

### Shaper, 3%
- **Role:** medicine, genetics, engineering, and **Reshaping**: altering a body's stratum markings, a crime outside the Crown's commission.
- **Marks:** teal-tinted sclera and long fingers. Many are partially augmented.
- **Culture:** curiosity, guild secrecy. Each Shaper swears the *Ordinance Oath* never to blur the strata, and every one knows it is broken in private for Crown clients.
- **Told:** "You keep the strata true."
- **Grievance:** they know the strata are artificial, because they make them. Some have lost faith in the Ordinance.

### Hand, 14%
- **Role:** pilots, merchants, artisans, engineers of the working world.
- **Marks:** bronze skin tone, quick dexterous hands.
- **Culture:** guilds, bargaining, ship-families. They are the most mobile stratum, and **the Unbound's smuggling network runs on Hand pilots.**
- **Told:** "Your skill is your worth."
- **Grievance:** licenses, tariffs, and Corvel's trade monopoly. Mobility makes them aware of how others live.

### Hearth, 32%
- **Role:** service, labor, entertainment, agriculture, domestic work.
- **Marks:** clay-red undertone. Bred for stamina and agreeableness, which works imperfectly.
- **Culture:** songs, kitchens, the oral memory of the **Kitchen War**. They're invisible to masters, so they overhear everything.
- **Told:** "Service is grace."
- **Grievance:** rations, collective punishment, no right to marry without license. They are the largest stratum, and **the most dangerous if they move together.**

### Delve, 40%
- **Role:** mining lumen under Kesh. Engineered for low light, low oxygen and compact strength.
- **Marks:** rust-colored hair, pupils that glint in the dark, small and dense frames.
- **Culture:** clans and shafts, burial songs, *the Lamp* (each clan keeps a flame that is never allowed to go out). Fierce loyalty, quick marriage, short lives (about 45 years).
- **Told:** **the Pioneer Covenant**. "The surface is death. You build tomorrow. Your grandchildren will walk in the light."
- **Grievance:** the quota, and the deaths it causes. Once they learn the truth, the Covenant itself becomes the grievance. **Discovering the lie is the single biggest unrest trigger in the world.**

---

## 4. The powers  [SIM]

Starting values (0–100 unless noted). Wealth is in *casks* of lumen-equivalent.

| Faction | Kind | Temperament | Power | Wealth | Military | Controls (sim locations) |
|---|---|---|---|---|---|---|
| **The Keystone Throne** | throne | pious (Orsolya's lean) | 70 | 400 | 30 | The Delve (via Warden), Hesper |
| **House Ardane** | house | martial | 60 | 180 | 55 | The Bastion |
| **House Corvel** | house | mercantile | 55 | 450 | 25 | Tether Station |
| **House Sethra** | house | pious | 45 | 200 | 20 | The Proving |
| **House Malvain** | house | cunning | 50 | 260 | 15 | Cinder |
| **The Unbound** | rebellion | zealous (uses cunning weights) | 5 | 20 | 8 | none (cells in 4 locations) |

### The Keystone Throne
The arbiter between the houses, seated in **the Spire** on Hesper. The Keystone gives up their house name, but nobody forgets where they came from. **Keystone Orsolya** (81, formerly Sethra) has ruled for 28 years: devout, rigid, now frail. She doubled the quota to end the Ring War and believes the Ordinance is divine. Real power increasingly runs through her **Hand of the Throne**, a Quill spymaster.
- **Wants:** stability, the quota met, the Ordinance upheld, an orderly succession.
- **Connections:** quota pressure → the Delve. Rules on house disputes. Sethra expects favor. Ardane resents being reined in after the Ring War.
- **Sim actions:** `raiseQuota`, `arbitrate`, `punishHouse`, `crackdown`.

### House Ardane, *"We Hold"*: martial
Seat: **Brannock**, a cold, iron-grey moon of foundries and training fields (off-map in v0.1). The house of generals. It won the Narrowing by the sword and supplies most of the Lattice's Lance officers. It holds **the Bastion**, the garrison that keeps Kesh quiet.
- **Leader:** **Marshal Casimir Ardane** (62). A brilliant commander who considers peace a slow defeat. He lost a son in the Ring War.
- **Heir:** **Ilse Ardane** (19). Entering the Proving this year, and expected to win it.
- **Wants:** the Throne, by Conclave or by force; revenge on Corvel.
- **Feuds:** **Corvel** (the Ring War), **Malvain** (blames them for a Narrowing assassination).
- **Leverage:** the Bastion's Lances can choke Kesh.
- **AI bias:** `attack`, `invest`, `crackdown`.

### House Corvel, *"All Things Have a Price"*: mercantile
Seat: **Lisse**, a ringed moon of docks, markets and pleasure-gardens. The richest house. It holds the **Tether Station charter**, so every cask of lumen passes through Corvel hands, and it lends money to the other three houses.
- **Leader:** **Mother-Factor Aurelie Corvel** (70). Patient, warm-mannered, merciless about debts.
- **Heir:** **Tobiah Corvel** (34). Ambitious, thinks his mother too cautious, and is quietly courted by Malvain.
- **Wants:** a Keystone they own, and no more wars that disrupt trade. Most of all, keeping the Tether.
- **Feuds:** **Ardane**. **Allied** loosely with **Malvain** through debt and marriage talks.
- **Leverage:** can slow the Tether, which starves everyone of ore and money.
- **AI bias:** `invest`, `ally`, `petition`.

### House Sethra, *"The Pattern Is Holy"*: pious
Seat: **Cael**, a moon of cathedral-archives where the original Ordinance is kept. Sethra treats the Lattice as sacred design. It runs **the Proving** and supplies the Throne's confessors. It is the smallest in arms and the largest in moral authority.
- **Leader:** **High Warden Benedek Sethra** (55). Orsolya's nephew, an ascetic and true believer, who sees the Unbound as heresy.
- **Wildcard:** **Sister-Examiner Veska Sethra** (41). Headmistress of the Proving. Secretly doubts the Ordinance after reading the sealed Architect journals.
- **Wants:** a Sethra successor to Orsolya; harsher enforcement of the strata; the Unbound exterminated.
- **Feuds:** **Malvain** (considers them godless). Courts **Ardane**'s swords.
- **AI bias:** `petition`, `crackdown`, `ally` (with the Throne).

### House Malvain, *"Nothing Is Forgotten"*: cunning
Seat: **Morrow**, a moon of perpetual twilight on Vael's far side. The quiet house. Malvain absorbed two rivals in the Narrowing without a battle. Its Quill clients run the Census and administer **Cinder**, Kesh's surface city. It has few soldiers and many secrets.
- **Leader:** **Lady Ysmay Malvain** (48). Courteous and unreadable, she keeps a file on every Crown alive.
- **Spymaster:** **Quill-Keeper Anselm Rooke** (Quill, 60). Runs Malvain's intelligence. He knows the Silent Shift records exist, because he erased them for the Warden.
- **Wants:** to choose the next Keystone without being seen to choose. Long term: to make the Throne dependent on Malvain's information.
- **Feuds:** **Ardane**, **Sethra**. Courts **Corvel**'s heir Tobiah.
- **Leverage:** blackmail, the Census, the Cinder bureaucracy. Malvain can make people disappear on paper.
- **AI bias:** `scheme`, `ally`, `petition`.

### The Unbound, *"Below Is Where the World Stands"*: rebellion
Born from the survivors of the **Silent Shift** (271 AL). Their symbol is **a lamp with an open hand around the flame**: the Delve clan-flame, guarded. They are a network of cells, each knowing only its neighbors.
- **The Ferryman:** unknown leader, never seen. Messages pass through Hand pilots. *(Secret: the Ferryman is several people, an Unbound council that keeps the myth of one leader.)*
- **Wants:** to expose the Pioneer Covenant to the whole Delve, then a general strike that stops the ore. Factions inside argue between strike and war.
- **Strength:** grows with total resentment. Their power in the sim represents organization, not soldiers.
- **AI actions:** `recruit`, `sabotage`, `riot`, `reveal` (late game: broadcast the Covenant lie).

#### Unbound cells  [SIM]
| Cell | Location | Contact | What it does |
|---|---|---|---|
| **The Ninth** | The Delve | **Old Hesk Tarrow** (Delve, 58), Silent Shift survivor | Oldest cell; recruits miners and keeps the memory of shaft 9 |
| **Kitchen Choir** | Cinder | **Mabry Sorrel** (Hearth, 33), a cook in the Malvain administrators' hall | Passes on overheard secrets. Kitchen War songs carry coded messages |
| **The Lift** | Tether Station | **Captain Jory Kade** (Hand, 40), ore-hauler pilot | Smuggling, couriers, sabotage on the Tether |
| **The Needle** | Hesper | **Doctor Ione Vasse** (Shaper, 47), Crown-commission body-sculptor | Can Reshape. **Key to the future Passing storyline** |
| *(dormant)* | The Bastion | **Sergeant Brandt Oakes** (Lance, 38), Ring War veteran | A Lance sympathizer, not yet committed. Recruiting him is a turning point |

---

## 5. Locations  [SIM]

Population is in thousands, by stratum. Unrest, oppression and resentment are 0–100.

| Location | Controller | Population (k) | Unrest | Oppression | Resentment | Ore / season | Garrison |
|---|---|---|---|---|---|---|---|
| **The Delve** (under Kesh) | Throne (Warden) | delve 900, hearth 20, lance 5, quill 3 | 45 | 60 | 55 | 100 | 15 |
| **Cinder** (Kesh surface) | Malvain | hearth 180, hand 60, quill 30, lance 8, shaper 5, crown 1 | 35 | 40 | 30 | 0 | 8 |
| **The Bastion** (Kesh) | Ardane | lance 25, hearth 10, quill 2, crown 0.2 | 10 | 30 | 10 | 0 | 40 |
| **Tether Station** (orbit) | Corvel | hand 40, hearth 25, quill 6, lance 4 | 25 | 35 | 20 | 0 | 6 |
| **The Proving** (on Orrin) | Sethra | crown 0.4 (cohort), lance 2, hearth 3, shaper 0.3 | 5 | 50 | 5 | 0 | 5 |
| **Hesper** (capital moon) | Throne | hearth 900, hand 300, quill 120, lance 60, shaper 40, crown 12 | 20 | 45 | 25 | 0 | 25 |

Starting **quota: 100 casks/season.** The Delve produces exactly enough at its current unrest, so any disruption causes a shortfall. That's deliberate.

### The Delve
Forty levels of shafts beneath Kesh's crust, lit by lumen-lamps and clan-flames. Clans live by shaft. The **Warden**, **Warden Galt Ressler** (Quill, 57, a Throne appointee), sets each shaft's share of the quota and posts the **Laurel**: an extra ration and honor for the shaft that mines most. It keeps clans competing instead of uniting. Shaft 9 is sealed and nobody speaks of it.
- **Connections:** ore → Tether Station. Enforced by the Bastion's Lances. Administered on paper by Cinder's Quills. The Ninth cell lives here.
- **Pressure point:** the quota, and the Covenant lie.

### Cinder
A domed surface city of refineries, administrative halls and Hearth tenements under Vael's amber light. It exists to manage Kesh and to be **invisible to the Delve.** The Malvain-run Quill offices hold the Census and the real mining records. Site of the 309 riots.
- **Connections:** administers the Delve. Hearth labor for the Tether. Kitchen Choir cell. Malvain's eyes on Kesh.

### The Bastion
A fortress carved into Kesh's crust above the main lifts, home to House Ardane's Kesh cohorts. Lances rotate down into the Delve for "Covenant patrols". They're told the miners are fragile pioneers who must be protected from panic.
- **Connections:** enforces the Delve. Loyal to Ardane before the Throne, which makes it a coup risk. Sergeant Oakes is here.

### Tether Station
The orbital end of the skyhook: docks, warehouses, ore-haulers and Corvel counting-houses. Every cask leaving Kesh is weighed here, and Corvel's tithe is taken before the Throne's.
- **Connections:** receives the Delve's ore and ships it to Hesper and the houses. Corvel's leverage. The Lift cell's smuggling routes.
- **Pressure point:** a battle or sabotage here disrupts shipping, which causes shortfalls, crackdowns and unrest. The world's main cause chain runs through this place.

### The Proving
Held on **Orrin**, a wild, half-terraformed moon of forests and storms. Each year about 200 Crown youths are dropped into the wilderness in rival cohorts and must take each other's strongholds. The winners gain rank and house patronage. Deaths are "regrettable and necessary". It's run by House Sethra and overseen by Sister-Examiner Veska.
- **Connections:** feeds the next generation of Crown power to every house. Ilse Ardane is in this year's cohort. It's the future stage for the Passing story.

### Hesper
The capital moon: terraced cities, the **Spire**, the Conclave hall, and the great households where most of the Hearth live and serve. The Kitchen War happened here.
- **Connections:** Keystone seat. Every house keeps an embassy. The Needle cell. It receives the Throne's tithe of ore.

### Off-map in v0.1 (lore only)
**Brannock** (Ardane), **Lisse** (Corvel), **Cael** (Sethra), **Morrow** (Malvain), and the farm-moons **Tamsin** and **Oriel**. These can be added as locations later.

---

## 6. Starting relations  [SIM]

Values run from −100 to 100 and are symmetric.

|  | Throne | Ardane | Corvel | Sethra | Malvain | Unbound |
|---|---|---|---|---|---|---|
| **Throne** | — | −10 | 20 | 50 | 10 | −100 |
| **Ardane** | −10 | — | **−65** | 25 | −45 | −90 |
| **Corvel** | 20 | **−65** | — | 0 | 35 | −70 |
| **Sethra** | 50 | 25 | 0 | — | −40 | −100 |
| **Malvain** | 10 | −45 | 35 | −40 | — | −60 |
| **Unbound** | −100 | −90 | −70 | −100 | −60 | — |

**Built-in tensions the sim should surface early:**
1. **Ardane ↔ Corvel** is near the war threshold (−50). A bad season restarts the Ring War, which threatens the Tether, which hits the quota.
2. **The Keystone's death** (Orsolya is 81, so she's likely to die within the first 20–40 seasons). That triggers a **Conclave**: each house's power plus its alliances decides the successor. Losers may refuse the result.
3. **Quota due to rise** at season 4, which pushes Delve unrest toward the revolt threshold.
4. **Malvain scheming** against whoever leads the Conclave race.

---

## 7. Key characters  [SIM]

About 40 NPCs in total. These 24 are hand-authored, and worldgen fills the rest (cohort members, officers, clan heads) from name tables.

| Name | Stratum | Age | Faction | Location | Traits | Role / hook |
|---|---|---|---|---|---|---|
| Keystone **Orsolya** | Crown | 81 | Throne | Hesper | pious, stubborn | Dying ruler. Her death opens the Conclave |
| **Lucan Thray** | Quill | 52 | Throne | Hesper | cunning, loyal | Hand of the Throne, the real administrator. His loyalty is up for grabs after Orsolya |
| **Marshal Dorota Venn** | Lance | 49 | Throne | Hesper | brave, loyal | Commands the Keystone's guard. Kingmaker in any coup |
| **Warden Galt Ressler** | Quill | 57 | Throne | The Delve | cruel, greedy | Ordered shaft 9 sealed. Sets the quotas |
| **Casimir Ardane** | Crown | 62 | Ardane | The Bastion* | brave, cruel, vengeful | Martial leader |
| **Ilse Ardane** | Crown | 19 | Ardane | The Proving | brave, proud | Heir in the Proving cohort |
| **Commander Rask Hollin** | Lance | 44 | Ardane | The Bastion | loyal, cruel | Runs Covenant patrols in the Delve |
| **Aurelie Corvel** | Crown | 70 | Corvel | Tether Station* | greedy, patient | Mercantile leader |
| **Tobiah Corvel** | Crown | 34 | Corvel | Tether Station | ambitious, greedy | Restless heir, courted by Malvain |
| **Factor Nell Brisk** | Hand | 39 | Corvel | Tether Station | greedy, clever | Runs the weighing floors, and skims |
| **Benedek Sethra** | Crown | 55 | Sethra | Hesper* | zealous, pious | Pious leader, Orsolya's nephew |
| **Veska Sethra** | Crown | 41 | Sethra | The Proving | doubting, clever | Headmistress who has read the Architect journals |
| **Brother Edrin Moll** | Quill | 30 | Sethra | The Proving | zealous | Proving examiner and informant |
| **Ysmay Malvain** | Crown | 48 | Malvain | Cinder* | cunning, patient | Cunning leader |
| **Anselm Rooke** | Quill | 60 | Malvain | Cinder | cunning, loyal | Spymaster. Erased the Silent Shift records |
| **Corin Malvain** | Crown | 18 | Malvain | The Proving | charming, cunning | Malvain's Proving candidate. Ilse's rival |
| **Old Hesk Tarrow** | Delve | 58 | Unbound | The Delve | brave, grieving | Silent Shift survivor, leads the Ninth |
| **Wren Tarrow** | Delve | 17 | — | The Delve | brave, curious | Hesk's granddaughter. Prime recruit |
| **Clan-mother Dagny Pell** | Delve | 46 | — | The Delve | loyal, proud | Wins the Laurel. Believes the Covenant |
| **Mabry Sorrel** | Hearth | 33 | Unbound | Cinder | clever, loyal | Kitchen Choir |
| **Captain Jory Kade** | Hand | 40 | Unbound | Tether Station | brave, greedy | The Lift, a smuggler |
| **Dr. Ione Vasse** | Shaper | 47 | Unbound | Hesper | clever, doubting | The Needle: can Reshape |
| **Sgt. Brandt Oakes** | Lance | 38 | Ardane | The Bastion | brave, bitter | Wavering Ring War veteran |
| **The Ferryman** | ? | ? | Unbound | ? | — | Not a real NPC. A myth the Unbound council maintains |

\* House leaders reside at their off-map seats; in v0.1 they're placed at their house's sim location.

**Name tables** for generation (ticket 0.2) follow these patterns:
- **Crown:** long, archaic (Casimir, Aurelie, Benedek)
- **Lance:** short and hard (Rask, Brandt, Dorota)
- **Quill:** formal (Anselm, Lucan, Galt)
- **Shaper:** soft and Latinate (Ione, Vesper, Corvina)
- **Hand:** practical, trade-ish (Jory, Nell, Tamsin)
- **Hearth:** warm, floral (Mabry, Sorrel, Linnet)
- **Delve:** one or two syllables, mineral (Hesk, Wren, Dagny, Flint, Ash, Mott)

---

## 8. Secrets

These are hidden truths. The sim can reveal them as world events, and each reveal moves big numbers.

| Secret | Who knows | If revealed |
|---|---|---|
| **The Pioneer Covenant is a lie**: Kesh's surface has been habitable for 250 years | Crown, Quills in Cinder, the Ninth cell (partially) | Delve resentment +40 and unrest spike, Unbound power jump. **The world's biggest lever** |
| **The Silent Shift was a cover-up** (912 dead, rescue refused for quota) | Ressler, Rooke, Hesk Tarrow | Delve unrest +20, Throne legitimacy −, Malvain exposed as complicit |
| **The Architect journals** say the strata were meant to be temporary, to be dissolved after 100 years | Veska Sethra, Sethra archive keepers | Sethra split, Throne legitimacy −, Shaper unrest + |
| **Tobiah Corvel is in Malvain's debt** (gambling, with letters) | Ysmay, Rooke | Corvel internal crisis; could flip the Conclave |
| **Ardane plans a Bastion coup** if the Conclave goes against them | Casimir, Hollin | Every house turns on Ardane, or joins them |
| **The Ferryman is a council** | The council (Hesk, Kade, Vasse, one unknown) | Unbound morale shock, infighting |
| **Natural Crown irises carry a ring that Reshaping can't fully copy** | Shapers (Vasse) | Seeds the game layer's Exposure mechanic later |

---

## 9. The engine of the world: how it all connects

These are the main **cause chains** the sim is built to produce. They're useful as test cases for causality (ARCHITECTURE §7.6).

1. **The ore chain:** quota ↑ → Delve shortfall → Warden crackdown → resentment ↑ → unrest floor ↑ → Unbound recruit → sabotage at Tether → shortfall again. *A vicious cycle the Throne can't see from Hesper.*
2. **The house war chain:** Ardane–Corvel relation < −50 → Ardane attacks Tether → shipping disrupted → shortfall → crackdown (chain 1). Corvel loses wealth → loans called in → other houses squeezed.
3. **The succession chain:** Orsolya dies → Conclave → houses scheme and ally for votes → a loser refuses the result → Bastion coup or a house war. The new Keystone's temperament changes Throne behavior (a martial Keystone means more oppression; a mercantile one means lower quotas but more debt).
4. **The truth chain:** an Unbound `reveal` of the Covenant lie → Delve-wide revolt → the Bastion must commit its garrison → Ardane is weakened elsewhere → rivals move.
5. **The Proving chain** (slow): Proving winners join houses and raise house power over the years. A dead heir changes a house's future leader and temperament.

---

## 10. Tone & style guide (for writing events later)

- **Grim but not hopeless.** Cruelty is systemic, not cartoonish. Most oppressors believe they're preventing the Starving Years from returning.
- **Every stratum has dignity and complicity.** Hearth informers, Delve clans that betray rivals for the Laurel, Lances who are kind.
- **Show the machine.** Chronicle lines should name the cause: "Warden Ressler doubled shifts in shafts 4–7 after Tether shipments fell short."
- **Avoid:** Roman names, gold/color caste labels, and anything that echoes *Red Rising*'s specific characters, places or terms. This world stands on its own.

---

## 11. Open questions for you

1. **Names:** keep *Ardane, Corvel, Sethra, Malvain, Keystone, Vael, Kesh, Hesper*? Any you want to change?
2. **Keystone:** I renamed "Sovereign" to **Keystone** because "Sovereign" is a strong *Red Rising* echo. Is that OK?
3. **The Covenant lie:** this is the world's biggest secret and lever. Do you want it known to the player from the start (dramatic irony), or discovered?
4. **Unbound ideology:** strike (reform) or war (overthrow)? Right now they're split internally, which the sim can play out.
5. **Scale:** add the off-map moons (Brannock, Lisse, Cael, Morrow) as sim locations in v0.1, or keep 6 locations for now?
