const ASIAKASNUMERO = "2";
const API_ITEMS_URL = "https://vectorsigma.org/briefer/api/v1/items?customer=2"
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
  let kaikkiLadattu = false;

  function tuotteenTeksti(tuote) {
    return ["name", "title", "description", "category"]
      .map((avain) => tuote[avain])
      .filter((arvo) => typeof arvo === "string")
      .join(" ");
  }

  function turvallinenHinta(arvo) {
    if (typeof arvo === "number") {
      return Number.isFinite(arvo) ? arvo : null;
    }

    if (typeof arvo === "string" && arvo.trim() !== "") {
      const hinta = Number(arvo);
      return Number.isFinite(hinta) ? hinta : null;
    }

    return null;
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
        (typeof tuote.name === "string" && tuote.name.trim()) ||
        (typeof tuote.title === "string" && tuote.title.trim()) ||
        "Nimetön tuote";

      const otsikko = document.createElement("h3");
      otsikko.textContent = nimi;
      kortti.append(otsikko);

      if (typeof tuote.description === "string" && tuote.description.trim()) {
        const kuvaus = document.createElement("p");
        kuvaus.textContent = tuote.description;
        kortti.append(kuvaus);
      }

      const hinta = turvallinenHinta(tuote.price);
      if (hinta !== null) {
        const hintaElementti = document.createElement("p");
        hintaElementti.textContent = `${hinta.toFixed(2)} €`;
        kortti.append(hintaElementti);
      }

      const kuvanOsoite =
        (typeof tuote.imageUrl === "string" && tuote.imageUrl.trim()) ||
        (typeof tuote.image === "string" && tuote.image.trim()) ||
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
      const eiTuotteita = tuotteet.length === 0;
      const eiHakutuloksia = tuotteet.length > 0 && suodatetut.length === 0;

      tyhjatulos.hidden = !eiTuotteita && !eiHakutuloksia;
      tyhjatulos.textContent = eiHakutuloksia
        ? "Hakuehdoilla ei löytynyt tuotteita."
        : "Tuotteita ei löytynyt.";
    }
  }

  function odota(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function retryAfterMs(vastaus, yritys) {
    const arvo = vastaus.headers.get("Retry-After");

    if (arvo) {
      const sekunteja = Number(arvo);
      if (Number.isFinite(sekunteja) && sekunteja >= 0) {
        return sekunteja * 1000;
      }

      const ajankohta = Date.parse(arvo);
      if (Number.isFinite(ajankohta)) {
        return Math.max(0, ajankohta - Date.now());
      }
    }

    return 1000 * 2 ** yritys;
  }

  async function haeJson(url, enintaanYrityksia = 4) {
    for (let yritys = 0; yritys < enintaanYrityksia; yritys++) {
      let vastaus;

      try {
        vastaus = await fetch(url);
      } catch {
        throw new Error(
          "Yhteys palveluun epäonnistui. Tarkista yhteys ja yritä uudelleen."
        );
      }

      if (vastaus.status === 429) {
        if (yritys === enintaanYrityksia - 1) {
          throw new Error(
            "Palvelu on liian ruuhkainen. Yritä hetken kuluttua uudelleen."
          );
        }

        await odota(retryAfterMs(vastaus, yritys));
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
    if (Array.isArray(data?.results)) return data.results;
    return [];
  }

  function poimiSeuraavaSivu(data) {
    return (
      data?.next ??
      data?.nextPage ??
      data?.nextCursor ??
      data?.pagination?.next ??
      data?.pagination?.nextCursor ??
      data?.data?.next ??
      data?.data?.nextPage ??
      data?.data?.pagination?.next ??
      null
    );
  }

  function rakennaUrl(sivu) {
    const url = new URL(API_ITEMS_URL);

    // Asiakasnumero lähetetään jokaisessa tuote-API-kutsussa.
    url.searchParams.set("customer", ASIAKASNUMERO);
    url.searchParams.set("lang", "fi");
    url.searchParams.set("limit", "6");

    if (sivu) {
      // API voi palauttaa joko seuraavan sivun URL:n tai sivutustunnisteen.
      try {
        const seuraavaUrl = new URL(sivu, API_ITEMS_URL);

        if (seuraavaUrl.pathname.endsWith("/items")) {
          seuraavaUrl.searchParams.set("customer", ASIAKASNUMERO);
          return seuraavaUrl;
        }
      } catch {
        // Sivutustunniste käsitellään alla.
      }

      url.searchParams.set("next", String(sivu));
    }

    return url;
  }

  async function haeTuotteet() {
    if (lataako || kaikkiLadattu) return;

    lataako = true;

    if (lataustila) {
      lataustila.textContent = "Ladataan tuotteita…";
    }
    if (virheviesti) {
      virheviesti.hidden = true;
      virheviesti.textContent = "";
    }
    if (naytaLisaapainike) {
      naytaLisaapainike.disabled = true;
    }

    try {
      const data = await haeJson(rakennaUrl(seuraavaSivu).toString());
      const uudetTuotteet = poimiTuotteet(data).filter(
        (tuote) => tuote && typeof tuote === "object"
      );

      tuotteet.push(...uudetTuotteet);
      seuraavaSivu = poimiSeuraavaSivu(data);
      kaikkiLadattu = !seuraavaSivu;

      renderoiTuotteet();

      if (naytaLisaapainike) {
        naytaLisaapainike.hidden = kaikkiLadattu;
      }
    } catch (virhe) {
      if (virheviesti) {
        virheviesti.textContent =
          virhe instanceof Error
            ? virhe.message
            : "Tietojen haussa tapahtui virhe.";
        virheviesti.hidden = false;
      }
    } finally {
      lataako = false;

      if (lataustila) {
        lataustila.textContent = "";
      }
      if (naytaLisaapainike) {
        naytaLisaapainike.disabled = false;
      }
    }
  }

  async function haeAsiakas() {
    if (!asiakastiedot) return;

    try {
      const url = new URL("https://vectorsigma.org/briefer/api/v1/customer");
      url.searchParams.set("customer", ASIAKASNUMERO);
      url.searchParams.set("lang", "fi");

      const data = await haeJson(url.toString());
      const customer = data?.customer ?? data?.data?.customer ?? data;

      asiakastiedot.replaceChildren();

      const otsikko = document.createElement("h3");
      otsikko.textContent =
        typeof customer?.name === "string" && customer.name.trim()
          ? customer.name
          : "Asiakastiedot";
      asiakastiedot.append(otsikko);

      if (
        typeof customer?.openingHours === "string" &&
        customer.openingHours.trim()
      ) {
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