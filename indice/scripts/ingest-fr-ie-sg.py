#!/usr/bin/env python3
"""
Gera indice/data-{fr,ie,sg}/meta.json a partir dos arquivos de medicao em
~/workspace/indice-expansao-medicao (fr-etab.parquet, fr-dept.csv,
ie-companies.csv.zip, sg/*.csv; duckdb em pylibs/ dessa pasta).

Schema de saida (exato):
{country, locale, geradoEm, competencia, fonte:{nome,url}, licenca, unidade,
 minimo, segmentos:[{slug,nome,codigo:[...]}], regioes:[{slug,nome}],
 stats:{regiaoSlug:{segmentoSlug:{e, anos:{ano:n}, faixas?:[n...],
        top?:[{nome,e}]}}}}

Segmentos derivados dos 112 de indice/data-uk/meta.json. Colisoes semanticas
de prefixo de 4 digitos (dois slugs UK caindo na mesma classe NAF/NACE) sao
agrupadas num segmento unico:
  restaurants+takeaways (5610), pubs-and-bars+social-clubs (5630),
  builders-domestic+builders-commercial (4120),
  antique-shops+second-hand-shops (4779),
  accountants+bookkeepers (6920)  -> 107 segmentos.
Codigos nativos listados por segmento (NAF completo, NACE 4 digitos, SSIC 5
digitos com crosswalk semantico proprio, pois SSIC nao segue o prefixo NACE).
Colisoes proprias do SSIC tambem agrupadas: butchers+fishmongers (47212) e
bookshops+newsagents (47610). Segmentos sem equivalente SSIC defensavel sao
omitidos em SG (carpet-and-flooring-shops, camping-and-caravan-sites,
driving-schools, floor-and-wall-covering). Nenhum codigo nativo e atribuido a
dois segmentos no mesmo pais (assert abaixo).

So celulas publicaveis entram em stats/segmentos/regioes:
  FR departamento x segmento >= 200; IE condado >= 20; SG distrito postal >= 20.
FR: estabelecimentos ativos (etatAdministratif='A'), departamento derivado do
  codeCommune (2A/2B e 971-976 tratados; geo '_'/'20'/COM/estrangeiro fora),
  faixas = contagens por trancheEffectifs na ordem FAIXAS_FR, top = 5 comunas
  da celula (libelleCommune como na fonte), anos = ano de dateCreation.
IE: status Normal, dedupe por company_num (primeira ocorrencia), condado so se
  unico no endereco (Dublin tambem via eircode comecando em D), anos =
  company_reg_date.
SG: status comecando por "Live" (Live, Live Company, Live (Receiver...)),
  dedupe por UEN (primeira ocorrencia), distrito postal (28) mapeado dos
  setores (2 primeiros digitos do codigo postal de 6 digitos; 81->D17,
  82->D19; setores sem distrito fora), anos = registration_incorporation_date.
Anos fora de 1900-2026 sao descartados de `anos` (datas bogus na fonte);
`e` conta todas as unidades da celula.
Unidade honesta: FR estabelecimentos ativos; IE empresas registradas;
SG entidades registradas (inclui sole proprietorships/partnerships).
"""
import csv
import glob
import io
import json
import os
import re
import sys
import unicodedata
import zipfile
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
INDICE = REPO / "indice"
SRC = Path(os.environ.get("INDICE_EXPANSAO_DIR",
                          Path.home() / "workspace" / "indice-expansao-medicao"))
sys.path.insert(0, str(SRC / "pylibs"))

ANO_MIN, ANO_MAX = 1900, 2026
# Ordem de `faixas` (FR): trancheEffectifsEtablissement
# NN=nao informado, 00=0, 01=1-2, 02=3-5, 03=6-9, 11=10-19, 12=20-49,
# 21=50-99, 22=100-199, 31=200-249, 32=250-499, 41=500-999, 42=1000-1999,
# 51=2000-4999, 52=5000-9999, 53=10000+
FAIXAS_FR = ["NN", "00", "01", "02", "03", "11", "12", "21", "22",
             "31", "32", "41", "42", "51", "52", "53"]

# (slug, nome_en, nome_fr, naf[], nace[], ssic[])
# nome_en vale para IE e SG salvo override em NOME_IE / NOME_SG.
SEGMENTOS = [
 ("restaurants-and-takeaways","Restaurants and takeaways","Restaurants et restauration rapide",
  ["56.10A","56.10B","56.10C"],["5610"],["56111","56112","56121","56122","56123","56140"]),
 ("pubs-bars-and-clubs","Pubs, bars and social clubs","Bars et débits de boissons",
  ["56.30Z"],["5630"],["56130"]),
 ("event-catering","Event caterers","Traiteurs et restauration événementielle",
  ["56.21Z"],["5621"],["56200"]),
 ("bakeries","Bakeries and bread manufacture","Boulangeries, pâtisseries et fabrication de pain",
  ["10.71A","10.71B","10.71C","10.71D"],["1071"],["10712","10719"]),
 ("convenience-stores","Supermarkets and convenience stores","Supermarchés, supérettes et alimentation générale",
  ["47.11A","47.11B","47.11C","47.11D","47.11E","47.11F"],["4711"],["47101","47102"]),
 ("greengrocers","Greengrocers","Commerces de fruits et légumes",
  ["47.21Z"],["4721"],["47211"]),
 ("butchers","Butchers","Boucheries et commerces de viandes",
  ["47.22Z"],["4722"],["47212"]),
 ("fishmongers","Fishmongers","Poissonneries",
  ["47.23Z"],["4723"],[]),
 ("bakery-and-sweet-shops","Bread and confectionery shops","Commerces de pain, pâtisserie et confiserie",
  ["47.24Z"],["4724"],["47213"]),
 ("off-licences","Off-licences and beverage shops","Commerces de boissons",
  ["47.25Z"],["4725"],["47220"]),
 ("specialist-food-shops","Specialist food shops","Commerces alimentaires spécialisés",
  ["47.29Z"],["4729"],["47214","47219"]),
 ("petrol-stations","Petrol stations","Stations-service et commerces de carburants",
  ["47.30Z"],["4730"],["47320"]),
 ("computer-shops","Computer and software shops","Commerces d'ordinateurs et de logiciels",
  ["47.41Z"],["4741"],["47412","47413","47414","47415"]),
 ("electrical-goods-shops","Electrical goods shops","Commerces d'électroménager et d'audiovisuel",
  ["47.43Z","47.54Z"],["4743","4754"],["47535"]),
 ("diy-and-hardware","DIY and hardware shops","Quincailleries et magasins de bricolage",
  ["47.52A","47.52B"],["4752"],["47521","47522","47529"]),
 ("carpet-and-flooring-shops","Carpet and flooring shops","Commerces de tapis et revêtements de sols et murs",
  ["47.53Z"],["4753"],[]),
 ("furniture-shops","Furniture and household goods shops","Commerces de meubles et d'équipement du foyer",
  ["47.59A","47.59B"],["4759"],["47531","47532","47533","47534","47539"]),
 ("bookshops","Bookshops","Librairies",
  ["47.61Z"],["4761"],["47610"]),
 ("newsagents","Newsagents and stationers","Presse et papeteries",
  ["47.62Z"],["4762"],[]),
 ("sports-goods-shops","Sports goods shops","Commerces d'articles de sport",
  ["47.64Z"],["4764"],["47630"]),
 ("toy-shops","Toy and game shops","Commerces de jeux et jouets",
  ["47.65Z"],["4765"],["47640"]),
 ("clothes-shops","Clothes shops","Magasins de vêtements",
  ["47.71Z"],["4771"],["47711","47712","47714","47715","47719"]),
 ("shoe-shops","Footwear shops","Magasins de chaussures",
  ["47.72A"],["4772"],["47713"]),
 ("pharmacies","Pharmacies","Pharmacies",
  ["47.73Z"],["4773"],["47722","47723"]),
 ("medical-goods-shops","Medical and orthopaedic goods shops","Commerces d'articles médicaux et orthopédiques",
  ["47.74Z"],["4774"],["47729"]),
 ("beauty-product-shops","Cosmetics and perfume shops","Commerces de parfumerie et cosmétiques",
  ["47.75Z"],["4775"],["47721"]),
 ("florists-and-garden-centres","Florists, garden and pet shops","Fleuristes, jardineries et animaleries",
  ["47.76Z"],["4776"],["47743","47744","47745","47746","47749"]),
 ("opticians","Opticians","Opticiens et commerces d'optique",
  ["47.78A"],["4778"],["47751"]),
 ("jewellers","Jewellers and watch shops","Bijouteries et horlogeries",
  ["47.77Z"],["4777"],["47731","47732","47733"]),
 ("antique-and-second-hand-shops","Antique and second-hand shops","Antiquités et commerces de biens d'occasion",
  ["47.79Z"],["4779"],["47741","47770"]),
 ("mobile-phone-shops","Mobile phone and telecom shops","Commerces de téléphonie et télécommunications",
  ["47.42Z"],["4742"],["47411"]),
 ("hairdressers","Hairdressers and beauty salons","Salons de coiffure et instituts de beauté",
  ["96.02A","96.02B"],["9602"],["96021","96022","96023","96029"]),
 ("laundries","Laundries and dry cleaners","Blanchisseries et teintureries",
  ["96.01A","96.01B"],["9601"],["96011","96012"]),
 ("funeral-directors","Funeral directors","Pompes funèbres",
  ["96.03Z"],["9603"],["96030"]),
 ("spas-and-wellbeing","Spas and wellbeing","Soins corporels et bien-être",
  ["96.04Z"],["9604"],["96024"]),
 ("gyms","Gyms and fitness centres","Centres de culture physique et salles de sport",
  ["93.13Z"],["9313"],["93111"]),
 ("sports-facilities","Sports facilities","Installations sportives",
  ["93.11Z"],["9311"],["93119"]),
 ("sports-clubs","Sports clubs","Clubs de sports",
  ["93.12Z"],["9312"],["93120"]),
 ("amusement-and-leisure","Amusement and leisure","Parcs d'attractions et loisirs",
  ["93.21Z","93.29Z"],["9321","9329"],["93201","93202","93203","93204","93209"]),
 ("gambling-and-betting","Betting shops and casinos","Jeux de hasard et d'argent",
  ["92.00Z"],["9200"],["92001","92002"]),
 ("hotels","Hotels","Hôtels",
  ["55.10Z"],["5510"],["55101"]),
 ("holiday-accommodation","Holiday accommodation","Hébergements touristiques et de courte durée",
  ["55.20Z"],["5520"],["55109","55900"]),
 ("camping-and-caravan-sites","Campsites and caravan parks","Terrains de camping et parcs de caravanes",
  ["55.30Z"],["5530"],[]),
 ("travel-agents","Travel agents","Agences de voyage",
  ["79.11Z"],["7911"],["79101","79102"]),
 ("gp-surgeries","GP surgeries","Médecine générale",
  ["86.21Z"],["8621"],["86201","86202"]),
 ("specialist-medical-practices","Specialist medical practices","Médecine spécialisée",
  ["86.22A","86.22B","86.22C"],["8622"],["86203"]),
 ("dentists","Dentists","Dentistes et soins dentaires",
  ["86.23Z"],["8623"],["86204"]),
 ("other-health-services","Physiotherapy and other health services","Autres services de santé",
  ["86.90A","86.90B","86.90C","86.90D","86.90E","86.90F"],["8690"],
  ["86901","86902","86903","86904","86905","86909"]),
 ("care-homes-nursing","Nursing care homes","Hébergements médicalisés pour personnes âgées",
  ["87.10A","87.10B","87.10C"],["8710"],["87010"]),
 ("care-homes-elderly","Care homes for older people","Hébergements sociaux pour personnes âgées",
  ["87.30A","87.30B"],["8730"],["87021"]),
 ("residential-care-other","Other residential care","Autres hébergements sociaux et médico-sociaux",
  ["87.20A","87.20B","87.90A","87.90B"],["8720","8790"],["87022","87029"]),
 ("child-day-care","Childcare and nurseries","Accueil de jeunes enfants et crèches",
  ["88.91A","88.91B"],["8891"],["88911","88912"]),
 ("pre-primary-education","Pre-school education","Enseignement pré-primaire et maternelles",
  ["85.10Z"],["8510"],["85100"]),
 ("driving-schools","Driving schools","Auto-écoles",
  ["85.53Z"],["8553"],[]),
 ("sports-and-recreation-education","Sports and recreation tuition","Enseignement de disciplines sportives et de loisirs",
  ["85.51Z"],["8551"],["85507"]),
 ("cultural-education","Music, dance and arts tuition","Enseignement culturel, musique et danse",
  ["85.52Z"],["8552"],["85508"]),
 ("vets","Vets","Vétérinaires",
  ["75.00Z"],["7500"],["75000"]),
 ("estate-agents","Estate agents","Agences immobilières",
  ["68.31Z"],["6831"],["68201"]),
 ("property-management","Property management","Administration de biens immobiliers",
  ["68.32A","68.32B"],["6832"],["68203","68209"]),
 ("solicitors","Solicitors and legal services","Services juridiques",
  ["69.10Z"],["6910"],["69101"]),
 ("accountants-and-bookkeepers","Accountants, bookkeepers and tax advisers","Comptables et conseillers fiscaux",
  ["69.20Z"],["6920"],["69201","69202"]),
 ("architects","Architects","Architectes",
  ["71.11Z"],["7111"],["71111"]),
 ("photographers","Photographers","Photographes",
  ["74.20Z"],["7420"],["74200"]),
 ("graphic-design","Graphic and design studios","Studios de design",
  ["74.10Z"],["7410"],["74111","74112","74113","74119","74191","74192","74193","74194","74199"]),
 ("advertising-agencies","Advertising agencies","Agences de publicité",
  ["73.11Z"],["7311"],["73100"]),
 ("it-consultancies","IT consultancies","Conseil en informatique",
  ["62.02A","62.02B"],["6202"],["62021","62022","62023"]),
 ("software-developers","Software developers","Développeurs de logiciels",
  ["62.01Z"],["6201"],["62011","62012","62013"]),
 ("car-dealers","Car dealers","Concessionnaires et commerces automobiles",
  ["45.11Z"],["4511"],["47311"]),
 ("garages","Garages and car repair","Garages et réparation automobile",
  ["45.20A","45.20B"],["4520"],["95301"]),
 ("car-parts-shops","Car parts shops","Commerces de pièces automobiles",
  ["45.32Z"],["4532"],["47313","47314"]),
 ("motorcycle-dealers","Motorcycle dealers and repairers","Commerces et réparation de motocycles",
  ["45.40Z"],["4540"],["47312"]),
 ("car-hire","Car and van hire","Location de voitures et véhicules utilitaires",
  ["77.11A","77.11B","77.12Z"],["7711","7712"],["77101","77109"]),
 ("taxis","Taxi firms","Taxis et transport de voyageurs avec chauffeur",
  ["49.32Z"],["4932"],["49214","49215"]),
 ("removals-and-freight","Removals and road freight","Déménagements et transport routier de fret",
  ["49.41A","49.41B","49.41C","49.42Z"],["4941","4942"],["49231","49232","49233"]),
 ("couriers","Couriers","Coursiers et activités postales",
  ["53.20Z"],["5320"],["53200"]),
 ("electricians","Electricians","Électriciens et travaux d'installation électrique",
  ["43.21A","43.21B"],["4321"],["43210"]),
 ("plumbers-and-heating","Plumbers and heating engineers","Plombiers, chauffagistes et climatisation",
  ["43.22A","43.22B"],["4322"],["43220"]),
 ("plasterers","Plasterers","Plâtriers",
  ["43.31Z"],["4331"],["43302"]),
 ("joiners","Joiners and carpenters","Menuisiers et charpentiers",
  ["43.32A","43.32B","43.32C"],["4332"],["43303"]),
 ("floor-and-wall-covering","Floor and wall covering fitters","Pose de revêtements de sols et murs",
  ["43.33Z"],["4333"],[]),
 ("painters-and-decorators","Painters and decorators","Peintres et vitriers",
  ["43.34Z"],["4334"],["43304"]),
 ("roofers","Roofers","Couvreurs et charpentiers",
  ["43.91A","43.91B"],["4391"],["43903"]),
 ("builders","Building construction firms","Entreprises de construction de bâtiments",
  ["41.20A","41.20B"],["4120"],["41001","41002","41009"]),
 ("other-construction-trades","Other building completion trades","Autres travaux de finition du bâtiment",
  ["43.39Z"],["4339"],["43301","43305","43306","43307","43309"]),
 ("scaffolders","Scaffolding and specialist builders","Échafaudages et travaux spécialisés de construction",
  ["43.99A","43.99B","43.99C","43.99D","43.99E"],["4399"],
  ["43901","43902","43904","43905","43906","43907","43909"]),
 ("cleaners","Cleaning services","Nettoyage courant de bâtiments",
  ["81.21Z"],["8121"],["81211","81212"]),
 ("other-cleaning","Other building cleaning","Autres services de nettoyage",
  ["81.22Z","81.29B"],["8122"],["81292","81299"]),
 ("landscaping-and-gardeners","Landscaping and gardening","Aménagement paysager et jardiniers",
  ["81.30Z"],["8130"],["81300"]),
 ("pest-control","Pest control","Dératisation, désinfection et désinsectisation",
  ["81.29A"],["8129"],["81291"]),
 ("security-services","Security services","Sécurité privée",
  ["80.10Z"],["8010"],["80100"]),
 ("computer-repair","Computer repair","Réparation d'ordinateurs",
  ["95.11Z"],["9511"],["95110"]),
 ("phone-repair","Phone and electronics repair","Réparation de téléphones et d'électronique",
  ["95.12Z","95.21Z"],["9512","9521"],["95120","95210"]),
 ("appliance-repair","Household appliance repair","Réparation d'électroménager",
  ["95.22Z"],["9522"],["95220"]),
 ("tattoo-and-other-personal-services","Tattoo and other personal services","Tatouage et autres services personnels",
  ["96.09Z"],["9609"],["96091","96093","96094","96095","96099"]),
 ("printing","Printers","Imprimeries",
  ["18.12Z"],["1812"],["18111","18112","18113","18121","18122","18129"]),
 ("sign-makers","Sign makers and engravers","Fabrication d'enseignes et autres produits manufacturés",
  ["32.99Z"],["3299"],["32901"]),
 ("museums-and-galleries","Museums and galleries","Musées et sites patrimoniaux",
  ["91.02Z"],["9102"],["91201","91209","91300","91400"]),
 ("arts-venues","Theatres and arts venues","Salles de spectacles et lieux culturels",
  ["90.04Z"],["9004"],["90310"]),
 ("arts-creative","Artists and creative businesses","Artistes et activités créatives",
  ["90.01Z","90.02Z","90.03A","90.03B"],["9001","9002","9003"],
  ["90110","90120","90190","90201","90202","90209","90390"]),
 ("employment-agencies","Recruitment agencies","Agences de recrutement et placement",
  ["78.10Z"],["7810"],["78101","78103","78104"]),
 ("temp-agencies","Temporary work agencies","Agences de travail temporaire",
  ["78.20Z"],["7820"],["78102"]),
 ("management-consultancies","Management consultancies","Conseil en affaires et gestion",
  ["70.22Z"],["7022"],["70201","70202","70203","70204","70205","70206","70209"]),
 ("engineering-consultancies","Engineering consultancies","Ingénierie et études techniques",
  ["71.12A","71.12B"],["7112"],["71121","71122","71123","71124","71125","71126","71129"]),
 ("insurance-brokers","Insurance brokers","Courtiers et agents d'assurance",
  ["66.22Z"],["6622"],["66221","66222"]),
 ("mortgage-and-financial-advisers","Financial advisers and fund managers","Conseillers financiers et gestion de fonds",
  ["66.19A","66.19B","66.30Z"],["6619","6630"],
  ["66191","66192","66193","66194","66195","66199",
   "66301","66302","66303","66304","66305","66306","66307","66309"]),
 ("storage-and-warehousing","Self-storage and warehousing","Entreposage et stockage",
  ["52.10A","52.10B"],["5210"],["52101","52102","52103","52109"]),
 ("driving-and-bus-transport","Bus and coach operators","Transports de voyageurs par autocar et autobus",
  ["49.39A","49.39B","49.39C"],["4939"],["49211","49212","49213"]),
]

# Ajustes de nome quando a classe nativa e mais ampla que o slug UK.
NOME_IE = {
 "shoe-shops": "Footwear and leather goods shops",
 "opticians": "Opticians and other specialised retail",
 "bookshops": "Bookshops and stationers",
 "pest-control": "Pest control and other cleaning services",
 "sign-makers": "Sign makers and other manufacturers",
 "engineering-consultancies": "Engineering and surveying consultancies",
 "driving-and-bus-transport": "Bus, coach and other passenger transport",
 "solicitors": "Legal services",
}
NOME_SG = {
 "butchers": "Butchers, fishmongers and meat/seafood shops",
 "bookshops": "Bookshops, newsagents and stationers",
 "specialist-food-shops": "Specialist food and health supplement shops",
 "off-licences": "Beverage shops",
 "electrical-goods-shops": "Household electrical appliance shops",
 "clothes-shops": "Clothes and accessories shops",
 "pharmacies": "Pharmacies and Chinese medicine shops",
 "spas-and-wellbeing": "Massage and reflexology services",
 "holiday-accommodation": "Hostels, dormitories and other short-stay accommodation",
 "gp-surgeries": "GP and general medical clinics",
 "plasterers": "Plastering and tiling contractors",
 "other-construction-trades": "Renovation and other building completion trades",
 "taxis": "Taxi and private-hire services",
 "temp-agencies": "Manpower contracting agencies",
 "museums-and-galleries": "Museums, heritage sites and gardens",
 "tattoo-and-other-personal-services": "Other personal services",
 "sign-makers": "Sign makers",
}
# Slugs finais em SG apos agrupar colisoes SSIC.
SLUG_SG = {"butchers": "butchers-and-fishmongers",
           "bookshops": "bookshops-and-newsagents"}

# Cada slug UK precisa estar coberto (direto ou via agrupamento).
AGRUPADOS_UK = {
 "restaurants": "restaurants-and-takeaways", "takeaways": "restaurants-and-takeaways",
 "pubs-and-bars": "pubs-bars-and-clubs", "social-clubs": "pubs-bars-and-clubs",
 "builders-domestic": "builders", "builders-commercial": "builders",
 "antique-shops": "antique-and-second-hand-shops",
 "second-hand-shops": "antique-and-second-hand-shops",
 "accountants": "accountants-and-bookkeepers",
 "bookkeepers": "accountants-and-bookkeepers",
}

def slugify(text):
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")

def segmentos_pais(pais):
    """Lista ordenada de dicts {slug,nome,codigo} + mapa codigo->slug."""
    idx = {"fr": 3, "ie": 4, "sg": 5}[pais]
    segs, code2slug = [], {}
    for row in SEGMENTOS:
        codes = row[idx]
        if not codes:
            continue
        slug = SLUG_SG.get(row[0], row[0]) if pais == "sg" else row[0]
        if pais == "fr":
            nome = row[2]
        elif pais == "ie":
            nome = NOME_IE.get(row[0], row[1])
        else:
            nome = NOME_SG.get(row[0], row[1])
        segs.append({"slug": slug, "nome": nome, "codigo": list(codes)})
        for c in codes:
            assert c not in code2slug, f"codigo {c} em dois segmentos ({pais})"
            code2slug[c] = slug
    return segs, code2slug

def montar(pais, meta_base, minimo, regioes_ordem, celulas):
    """celulas: {(regiao_slug, segmento_slug): dict(e, anos, faixas?, top?)} ja
    filtradas pelo minimo. Regioes/segmentos sem celula publicavel saem."""
    segs, _ = segmentos_pais(pais)
    seg_com_celula = {s for (_, s) in celulas}
    reg_com_celula = {r for (r, _) in celulas}
    segmentos = [s for s in segs if s["slug"] in seg_com_celula]
    regioes = [r for r in regioes_ordem if r["slug"] in reg_com_celula]
    stats = {}
    for reg in regioes:
        stats[reg["slug"]] = {}
        for seg in segmentos:
            cel = celulas.get((reg["slug"], seg["slug"]))
            if cel:
                stats[reg["slug"]][seg["slug"]] = cel
    meta = dict(meta_base)
    meta["minimo"] = minimo
    meta["segmentos"] = segmentos
    meta["regioes"] = regioes
    meta["stats"] = stats
    out = INDICE / f"data-{pais}" / "meta.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(meta, ensure_ascii=False, separators=(",", ":")),
                   encoding="utf-8")
    n_cel = sum(len(v) for v in stats.values())
    print(f"{pais.upper()}: celulas={n_cel} hubs_regiao={len(regioes)} "
          f"hubs_segmento={len(segmentos)} "
          f"total_urls={n_cel + len(regioes) + len(segmentos)} "
          f"(+1 hub pais = {n_cel + len(regioes) + len(segmentos) + 1}) "
          f"tamanho={out.stat().st_size} bytes -> {out}")
    return meta

def celula(e, anos, faixas=None, top=None):
    c = {"e": e, "anos": {str(a): anos[a] for a in sorted(anos)}}
    if faixas is not None:
        c["faixas"] = faixas
    if top is not None:
        c["top"] = top
    return c

# ---------------------------------------------------------------- FR
def ingest_fr(gerado_em):
    import duckdb
    # Nomes de departamento de fr-dept.csv; '_' e '20' excluidos.
    dept_nome = {}
    with open(SRC / "fr-dept.csv", newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["departement"] not in ("_", "20"):
                dept_nome[r["departement"]] = r["nom_departement"]
    regioes = [{"slug": f"{d.lower()}-{slugify(dept_nome[d])}", "nome": dept_nome[d]}
               for d in sorted(dept_nome, key=lambda x: (len(x), x))]
    slug_por_dept = {d: f"{d.lower()}-{slugify(dept_nome[d])}" for d in dept_nome}
    _, code2slug = segmentos_pais("fr")
    codes = sorted(code2slug)
    placeholders = ",".join("?" * len(codes))
    dept_sql = """CASE
        WHEN codeCommuneEtablissement IS NULL THEN '_'
        WHEN substr(codeCommuneEtablissement,1,2) IN ('2A','2B')
            THEN substr(codeCommuneEtablissement,1,2)
        WHEN substr(codeCommuneEtablissement,1,2) = '97'
            THEN substr(codeCommuneEtablissement,1,3)
        ELSE substr(codeCommuneEtablissement,1,2) END"""
    base = f"""FROM read_parquet('{SRC / 'fr-etab.parquet'}')
        WHERE etatAdministratifEtablissement = 'A'
          AND activitePrincipaleEtablissement IN ({placeholders})"""
    con = duckdb.connect()
    con.execute("SET memory_limit='2GB'; SET threads=2;")

    totais, faixas = Counter(), defaultdict(Counter)
    for dept, naf, tranche, n in con.execute(
            f"SELECT {dept_sql}, activitePrincipaleEtablissement, "
            f"trancheEffectifsEtablissement, count(*) {base} GROUP BY 1,2,3",
            codes).fetchall():
        if dept not in dept_nome:
            continue
        chave = (slug_por_dept[dept], code2slug[naf])
        totais[chave] += n
        faixas[chave][tranche if tranche in FAIXAS_FR else "NN"] += n

    anos = defaultdict(Counter)
    for dept, naf, ano, n in con.execute(
            f"SELECT {dept_sql}, activitePrincipaleEtablissement, "
            f"year(dateCreationEtablissement), count(*) {base} GROUP BY 1,2,3",
            codes).fetchall():
        if dept in dept_nome and ano and ANO_MIN <= ano <= ANO_MAX:
            anos[(slug_por_dept[dept], code2slug[naf])][ano] += n

    comunas = defaultdict(Counter)
    for dept, naf, commune, libelle, n in con.execute(
            f"SELECT {dept_sql}, activitePrincipaleEtablissement, "
            f"codeCommuneEtablissement, libelleCommuneEtablissement, count(*) "
            f"{base} GROUP BY 1,2,3,4", codes).fetchall():
        if dept in dept_nome and libelle:
            comunas[(slug_por_dept[dept], code2slug[naf])][libelle] += n

    celulas = {}
    for chave, e in totais.items():
        if e < 200:
            continue
        top = [{"nome": nome, "e": n}
               for nome, n in comunas[chave].most_common(5)]
        celulas[chave] = celula(
            e, anos[chave],
            faixas=[faixas[chave][b] for b in FAIXAS_FR], top=top)
    meta_base = {
        "country": "FR", "locale": "fr-FR", "geradoEm": gerado_em,
        # Stock Sirene de 01/12/2026 = imagem de 30/11/2026.
        "competencia": "2026-11",
        "fonte": {"nome": "Base Sirene des entreprises et de leurs établissements — INSEE (data.gouv.fr)",
                  "url": "https://www.data.gouv.fr/datasets/base-sirene-des-entreprises-et-de-leurs-etablissements-siren-siret/"},
        "licenca": "Licence Ouverte / Open Licence 2.0 (Etalab)",
        "unidade": "établissements actifs",
    }
    montar("fr", meta_base, 200, regioes, celulas)

# ---------------------------------------------------------------- IE
CONDADOS_IE = ["Carlow", "Cavan", "Clare", "Cork", "Donegal", "Dublin",
               "Galway", "Kerry", "Kildare", "Kilkenny", "Laois", "Leitrim",
               "Limerick", "Longford", "Louth", "Mayo", "Meath", "Monaghan",
               "Offaly", "Roscommon", "Sligo", "Tipperary", "Waterford",
               "Westmeath", "Wexford", "Wicklow"]

def ingest_ie(gerado_em):
    _, code2slug = segmentos_pais("ie")
    regioes = [{"slug": slugify(c), "nome": c} for c in CONDADOS_IE]
    regex = {c: re.compile(r"\b" + re.escape(c.upper()) + r"\b")
             for c in CONDADOS_IE}

    def norm(x):
        return unicodedata.normalize("NFKD", x or "").encode(
            "ascii", "ignore").decode().upper()

    totais, anos = Counter(), defaultdict(Counter)
    vistos = set()
    with zipfile.ZipFile(SRC / "ie-companies.csv.zip") as z:
        with z.open("companies.csv") as f:
            reader = csv.DictReader(io.TextIOWrapper(
                f, encoding="utf-8-sig", newline=""))
            for row in reader:
                num = (row["company_num"] or "").strip()
                if num in vistos:
                    continue
                vistos.add(num)
                if (row["company_status"] or "").strip() != "Normal":
                    continue
                raw = (row["nace_v2_code"] or "").strip()
                try:
                    code = f"{int(float(raw)):04d}" if raw else ""
                except ValueError:
                    code = ""
                seg = code2slug.get(code)
                if not seg:
                    continue
                addr = norm(" ".join(row[f"company_address_{i}"] or ""
                                     for i in range(1, 5)))
                achados = {c for c, rx in regex.items() if rx.search(addr)}
                if (row["eircode"] or "").strip().upper().startswith("D"):
                    achados.add("Dublin")
                if len(achados) != 1:
                    continue
                chave = (slugify(next(iter(achados))), seg)
                totais[chave] += 1
                ano = (row["company_reg_date"] or "")[:4]
                if ano.isdigit() and ANO_MIN <= int(ano) <= ANO_MAX:
                    anos[chave][int(ano)] += 1
    celulas = {ch: celula(e, anos[ch]) for ch, e in totais.items() if e >= 20}
    meta_base = {
        "country": "IE", "locale": "en-IE", "geradoEm": gerado_em,
        "competencia": "2026-12",
        "fonte": {"nome": "Company Records — Companies Registration Office (CRO), Ireland",
                  "url": "https://opendata.cro.ie/dataset/companies"},
        "licenca": "Creative Commons Attribution 4.0 International (CC BY 4.0)",
        "unidade": "registered companies",
    }
    montar("ie", meta_base, 20, regioes, celulas)

# ---------------------------------------------------------------- SG
# Distrito postal -> (setores, rotulo de area)
DISTRITOS_SG = {
 1: ([1,2,3,4,5,6], "Raffles Place, Marina and Cecil"),
 2: ([7,8], "Anson and Tanjong Pagar"),
 3: ([14,15,16], "Queenstown and Tiong Bahru"),
 4: ([9,10], "Telok Blangah and HarbourFront"),
 5: ([11,12,13], "Pasir Panjang and Clementi"),
 6: ([17], "City Hall and High Street"),
 7: ([18,19], "Beach Road, Bugis and Golden Mile"),
 8: ([20,21], "Little India and Farrer Park"),
 9: ([22,23], "Orchard, Cairnhill and River Valley"),
 10: ([24,25,26,27], "Tanglin, Holland and Bukit Timah"),
 11: ([28,29,30], "Newton and Novena"),
 12: ([31,32,33], "Toa Payoh, Serangoon and Balestier"),
 13: ([34,35,36,37], "MacPherson and Braddell"),
 14: ([38,39,40,41], "Geylang and Eunos"),
 15: ([42,43,44,45], "Katong, Joo Chiat and Amber Road"),
 16: ([46,47,48], "Bedok, Upper East Coast and Siglap"),
 17: ([49,50,81], "Loyang and Changi"),
 18: ([51,52], "Tampines and Pasir Ris"),
 19: ([53,54,55,82], "Serangoon Garden, Hougang, Punggol and Sengkang"),
 20: ([56,57], "Bishan and Ang Mo Kio"),
 21: ([58,59], "Upper Bukit Timah and Clementi Park"),
 22: ([60,61,62,63,64], "Jurong"),
 23: ([65,66,67,68], "Hillview, Bukit Panjang and Choa Chu Kang"),
 24: ([69,70,71], "Lim Chu Kang and Tengah"),
 25: ([72,73], "Kranji and Woodgrove"),
 26: ([77,78], "Upper Thomson and Springleaf"),
 27: ([75,76], "Yishun and Sembawang"),
 28: ([79,80], "Seletar and Yio Chu Kang"),
}
SETOR_PARA_DISTRITO = {s: d for d, (setores, _) in DISTRITOS_SG.items()
                       for s in setores}

def ingest_sg(gerado_em):
    _, code2slug = segmentos_pais("sg")
    regioes = [{"slug": f"district-{d:02d}",
                "nome": f"District {d:02d} — {DISTRITOS_SG[d][1]}"}
               for d in sorted(DISTRITOS_SG)]
    totais, anos = Counter(), defaultdict(Counter)
    vistos = set()
    for path in sorted(glob.glob(str(SRC / "sg" / "*.csv"))):
        with open(path, newline="", encoding="utf-8-sig",
                  errors="replace") as f:
            for row in csv.DictReader(f):
                uen = (row.get("uen") or "").strip()
                if not uen or uen in vistos:
                    continue
                vistos.add(uen)
                status = (row.get("entity_status_description") or "").strip()
                if not status.lower().startswith("live"):
                    continue
                code = re.sub(r"\D", "", row.get("primary_ssic_code") or "")
                seg = code2slug.get(code)
                if not seg:
                    continue
                pc = re.sub(r"\D", "", row.get("postal_code") or "")
                if len(pc) == 5:
                    pc = pc.zfill(6)
                if len(pc) != 6:
                    continue
                distrito = SETOR_PARA_DISTRITO.get(int(pc[:2]))
                if not distrito:
                    continue
                chave = (f"district-{distrito:02d}", seg)
                totais[chave] += 1
                ano = (row.get("registration_incorporation_date") or "")[:4]
                if ano.isdigit() and ANO_MIN <= int(ano) <= ANO_MAX:
                    anos[chave][int(ano)] += 1
    celulas = {ch: celula(e, anos[ch]) for ch, e in totais.items() if e >= 20}
    meta_base = {
        "country": "SG", "locale": "en-SG", "geradoEm": gerado_em,
        # ACRA via data.gov.sg: dados ate out/2026, atualizado em 16/11/2026.
        "competencia": "2026-10",
        "fonte": {"nome": "ACRA Information on Corporate Entities — Accounting and Corporate Regulatory Authority, via data.gov.sg",
                  "url": "https://data.gov.sg/datasets?query=ACRA&resultId=d_85518d970b8178975850457f60f1e738"},
        "licenca": "Singapore Open Data Licence 1.0",
        "unidade": "registered entities",
    }
    montar("sg", meta_base, 60, regioes, celulas)  # corte de qualidade: crosswalk SSIC correto gera mais celulas

def main():
    # Confere a derivacao a partir dos 112 segmentos UK.
    uk = json.loads((INDICE / "data-uk" / "meta.json").read_text("utf-8"))
    slugs_finais = {row[0] for row in SEGMENTOS}
    for seg in uk["segmentos"]:
        destino = AGRUPADOS_UK.get(seg["slug"], seg["slug"])
        assert destino in slugs_finais, f"slug UK sem destino: {seg['slug']}"
    assert len(uk["segmentos"]) == 112 and len(SEGMENTOS) == 107
    gerado_em = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    ingest_fr(gerado_em)
    ingest_ie(gerado_em)
    ingest_sg(gerado_em)

if __name__ == "__main__":
    main()
