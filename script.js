const API_BASE = "https://vectorsigma.org/briefer/api/v1/customer?customer=2&lang=fi";
const ASIAKASNUMERO = "2";

const haku = document.querySelector("#haku");
const hakutulos = document.querySelector("#hakutulos");
const lista = document.querySelector("#tuotelista");
const lataustila = document.querySelector("#lataustila");
const virheviesti = document.querySelector("#virheviesti");
const tyhjatulos = document.querySelector("#tyhjatulos");
const naytaLisaapainike = document.querySelector("#naytaLisaapainike");
const asiakastiedot = document.querySelector("#asiakastiedot");

if (lista) {
  const tuotteet = [];
  let seuraavaSivu = null;
  let lataako = false;
  let ensimmäinenLatausTehty = false;

  function tuotteenTeksti(tuote) {
    return ["name", "title", "description", "category"]
      .map((avain) => tuote[avain])
      .filter((arvo) => typeof arvo === "string")
      .join(" ");
  }

  function renderoiTuotteet() {
    lista.querySelectorAll(".tuote").forEach((elementti) => elementti.remove());

    const hakusana = haku?.value.trim().toLocaleLowerCase("fi") || "";
    const suodatetut = tuotteet.filter((tuote) =>
      tuotteenTeksti(tuote).toLocaleLowerCase("fi").includes(hakusana)
    );

    suodatetut.forEach((tuote) => {
      const kortti = document.createElement("article");
      kortti.className = "tuote";

      const nimi =
        (typeof tuote.name === "string" && tuote.name) ||
        (typeof tuote.title === "string" && tuote.title) ||
        "Nimetön tuote";

      const otsikko = document.createElement("h3");
      otsikko.textContent = nimi;
      kortti.append(otsikko);

      if (typeof tuote.description === "string" && tuote.description) {
        const kuvaus = document.createElement("p");
        kuvaus.textContent = tuote.description;
        kortti.append(kuvaus);
      }

      const hinta =
        typeof tuote.price === "number"
          ? tuote.price
          : typeof tuote.price === "string" && tuote.price.trim()
            ? Number(tuote.price)
            : NaN;

      if (Number.isFinite(hinta)) {
        const hintaElementti = document.createElement("p");
        hintaElementti.textContent = `${hinta.toFixed(2)} €`;
        kortti.append(hintaElementti);
      }

      const kuvanOsoite =
        (typeof tuote.imageUrl === "string" && tuote.imageUrl) ||
        (typeof tuote.image === "string" && tuote.image) ||
        "";

      if (kuvanOsoite) {
        const kuva = document.createElement("img");
        kuva.src = kuvanOsoite;
        kuva.alt = nimi;
        kuva.loading = "lazy";
        kuva.addEventListener("error", () => kuva.remove(), { once: true });
        kortti.append(kuva);
      }

      if (naytaLisaapainike?.parentElement === lista) {
        lista.insertBefore(kortti, naytaLisaapainike);
      } else {
        lista.append(kortti);
      }
    });

    if (hakutulos) {
      hakutulos.textContent = hakusana
        ? `Näytetään ${suodatetut.length} hakutulosta.`
        : `Näytetään ${suodatetut.length} tuotetta.`;
    }

    if (tyhjatulos) {
      tyhjatulos.hidden = suodatetut.length > 0;
      tyhjatulos.textContent = tuotteet.length
        ? "Hakuehdoilla ei löytynyt tuotteita."
        : "Tuotteita ei löytynyt.";
    }
  }

  function odota(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function haeJson(url, enintaanYrityksia = 4) {
    for (let yritys = 0; yritys < enintaanYrityksia; yritys++) {
      let vastaus;

      try {
        vastaus = await fetch(url);
      } catch {
        throw new Error("Yhteys palveluun epäonnistui. Tarkista yhteys ja yritä uudelleen.");
      }

      if (vastaus.status === 429) {
        if (yritys === enintaanYrityksia - 1) {
          throw new Error("Palvelu on liian ruuhkainen. Yritä hetken kuluttua uudelleen.");
        }

        const retryAfter = vastaus.headers.get("Retry-After");
        const sekunteja = retryAfter ? Number(retryAfter) : NaN;
        const odotusaika =
          Number.isFinite(sekunteja) && sekunteja >= 0
            ? sekunteja * 1000
            : 1000 * 2 ** yritys;

        await odota(odotusaika);
        continue;
      }

      if (!vastaus.ok) {
        throw new Error(`Tietojen haku epäonnistui (HTTP ${vastaus.status}).`);
      }

      try {
        return await vastaus.json();
      } catch {
        throw new Error("Palvelu palautti virheellistä tietoa.");
      }
    }

    throw new Error("Tietojen haku epäonnistui usean yrityksen jälkeen.");
  }

  function poimiTuotteet(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.items)) return data.items;
    if (Array.isArray(data?.data)) return data.data;
    if (Array.isArray(data?.data?.items)) return data.data.items;
    return [];
  }

  function poimiSeuraavaSivu(data) {
    return (
      data?.next ??
      data?.nextPage ??
      data?.pagination?.next ??
      data?.pagination?.nextCursor ??
      data?.data?.next ??
      data?.data?.pagination?.next ??
      null
    );
  }

  async function haeTuotteet() {
    if (lataako || (ensimmäinenLatausTehty && !seuraavaSivu)) return;

    lataako = true;
    if (lataustila) lataustila.textContent = "Ladataan…";
    if (virheviesti) {
      virheviesti.hidden = true;
      virheviesti.textContent = "";
    }

    try {
      const url = new URL(`${API_BASE}/items`);
      url.searchParams.set("customer", ASIAKASNUMERO);
      url.searchParams.set("limit", "6");

      if (seuraavaSivu) {
        // Seuraava sivu voi olla joko URL tai sivutusavain.
        try {
          const seuraavaUrl = new URL(seuraavaSivu, url);
          if (seuraavaUrl.pathname.endsWith("/items")) {
            seuraavaUrl.searchParams.set("customer", ASIAKASNUMERO);
            url.href = seuraavaUrl.href;
          } else {
            url.searchParams.set("next", seuraavaSivu);
          }
        } catch {
          url.searchParams.set("next", seuraavaSivu);
        }
      }

      const data = await haeJson(url.toString());
      const uudetTuotteet = poimiTuotteet(data).filter(
        (tuote) => tuote && typeof tuote === "object"
      );

      tuotteet.push(...uudetTuotteet);
      seuraavaSivu = poimiSeuraavaSivu(data);
      ensimmäinenLatausTehty = true;

      renderoiTuotteet();

      if (naytaLisaapainike) {
        naytaLisaapainike.hidden = !seuraavaSivu;
      }
    } catch (virhe) {
      if (virheviesti) {
        virheviesti.textContent =
          virhe instanceof Error ? virhe.message : "Tietojen haussa tapahtui virhe.";
        virheviesti.hidden = false;
      }
    } finally {
      lataako = false;
      if (lataustila) lataustila.textContent = "";
    }
  }

  async function haeAsiakas() {
    if (!asiakastiedot) return;

    try {
      const url = new URL(`${API_BASE}/customer`);
      url.searchParams.set("customer", ASIAKASNUMERO);

      const data = await haeJson(url.toString());
      const customer = data?.customer ?? data?.data?.customer ?? data;

      asiakastiedot.replaceChildren();

      const otsikko = document.createElement("h3");
      otsikko.textContent =
        typeof customer?.name === "string" ? customer.name : "Asiakastiedot";
      asiakastiedot.append(otsikko);

      if (typeof customer?.openingHours === "string") {
        const aukioloajat = document.createElement("p");
        aukioloajat.textContent = `Aukioloajat: ${customer.openingHours}`;
        asiakastiedot.append(aukioloajat);
      }
    } catch {
      asiakastiedot.textContent = "Asiakastietojen haku epäonnistui.";
    }
  }

  haku?.addEventListener("input", renderoiTuotteet);
  naytaLisaapainike?.addEventListener("click", haeTuotteet);

  haeTuotteet();
  haeAsiakas();
}
(() => {
  const newsElement = document.querySelector("#news");
  if (!newsElement) return;

  const NEWS_API_URL = "https://vectorsigma.org/briefer/api/v1/news?customer=2&lang=fi";
  const statusElement = document.querySelector("#news-status");
  const STORAGE_KEY = "lapuan-lepakot-luetut-uutiset";

  function haeLuetut() {
    try {
      const tallennetut = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return new Set(Array.isArray(tallennetut) ? tallennetut : []);
    } catch {
      return new Set();
    }
  }

  function poimiUutiset(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.items)) return data.items;
    if (Array.isArray(data?.news)) return data.news;
    if (Array.isArray(data?.data)) return data.data;
    if (Array.isArray(data?.data?.items)) return data.data.items;
    return [];
  }

  function muotoilePaivamaara(paivamaara) {
    const osat = /^(\d{4})-(\d{2})-(\d{2})$/.exec(paivamaara || "");
    return osat ? `${Number(osat[3])}.${Number(osat[2])}.${osat[1]}` : paivamaara || "";
  }

  function naytaUutiset(uutiset) {
    newsElement.querySelectorAll(".news-item").forEach((uutinen) => uutinen.remove());

    const luetut = haeLuetut();

    uutiset.slice(0, 3).forEach((uutinen) => {
      if (!uutinen || uutinen.id == null) return;

      const kortti = document.createElement("article");
      kortti.className = "news-item";
      kortti.dataset.id = String(uutinen.id);

      const luettu = luetut.has(String(uutinen.id));
      kortti.dataset.read = String(luettu);

      const paivamaara = document.createElement("time");
      paivamaara.textContent = muotoilePaivamaara(uutinen.publishedAt);
      kortti.append(paivamaara);

      const otsikko = document.createElement("h3");
      otsikko.textContent = uutinen.title ?? "";
      kortti.append(otsikko);

      const teksti = document.createElement("p");
      teksti.textContent = uutinen.text ?? uutinen.content ?? "";
      kortti.append(teksti);

      const painike = document.createElement("button");
      painike.type = "button";
      painike.textContent = luettu ? "Luettu" : "Merkitse luetuksi";
      painike.disabled = luettu;
      painike.addEventListener("click", () => {
        const uudetLuetut = haeLuetut();
        uudetLuetut.add(String(uutinen.id));

        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify([...uudetLuetut]));
        } catch {
          // Uutiset pysyvät käytettävinä, vaikka tallennus ei onnistu.
        }

        kortti.dataset.read = "true";
        painike.textContent = "Luettu";
        painike.disabled = true;
      });
      kortti.append(painike);

      newsElement.append(kortti);
    });
  }

  async function haeUutiset() {
    if (!NEWS_API_URL || NEWS_API_URL.startsWith("LISÄÄ_")) return;

    try {
      const response = await fetch(NEWS_API_URL);
      if (!response.ok) throw new Error("Uutisten haku epäonnistui.");

      const data = await response.json();
      naytaUutiset(poimiUutiset(data));
    } catch {
      // Uutisvirhe ei näytä hälytyksiä eikä vaikuta muuhun etusivuun.
      if (statusElement) statusElement.textContent = "";
    }
  }

  haeUutiset();
})();