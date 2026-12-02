const haku = document.querySelector("#haku");
const hakutulos = document.querySelector("#hakutulos");
const lista = document.querySelector("#tuotelista");
const lataustila = document.querySelector("#lataustila");
const virheviesti = document.querySelector("#virheviesti");
const tyhjatulos = document.querySelector("#tyhjatulos");
const naytaLisaapainike = document.querySelector("#naytaLisaapainike");
const asiakastiedot = document.querySelector("#asiakastiedot");

const API_BASE = "https://lapuan-lepakot.fi/briefer/api/v1/customer?customer=12";
const ASIAKASNUMERO = "12";

if (lista) {
  const tuotteet = [];
  let seuraavaSivu = null;
  let lataako = false;
  let ensimmäinenLatausTehty = false;

  function tuotteenTeksti(tuote) {
    return [
      tuote.name,
      tuote.title,
      tuote.description,
      tuote.category,
    ]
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

      const otsikko = document.createElement("h3");
      otsikko.textContent = tuote.name || tuote.title || "Nimetön tuote";
      kortti.append(otsikko);

      if (typeof tuote.description === "string" && tuote.description) {
        const kuvaus = document.createElement("p");
        kuvaus.textContent = tuote.description;
        kortti.append(kuvaus);
      }

      const hintaNumero =
        typeof tuote.price === "number" ? tuote.price : Number(tuote.price);

      if (Number.isFinite(hintaNumero)) {
        const hinta = document.createElement("p");
        hinta.textContent = `${hintaNumero.toFixed(2)} €`;
        kortti.append(hinta);
      }

      if (typeof tuote.imageUrl === "string" && tuote.imageUrl) {
        const kuva = document.createElement("img");
        kuva.src = tuote.imageUrl;
        kuva.alt = tuote.name || tuote.title || "Tuotteen kuva";
        kuva.addEventListener("error", () => kuva.remove(), { once: true });
        kortti.append(kuva);
      }

      lista.insertBefore(kortti, naytaLisaapainike);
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

  async function haeJson(url, yrityksia = 3) {
    for (let yritys = 0; yritys < yrityksia; yritys++) {
      const vastaus = await fetch(url);

      if (vastaus.status === 429 && yritys < yrityksia - 1) {
        const retryAfter = Number(vastaus.headers.get("Retry-After"));
        const odotusaika =
          Number.isFinite(retryAfter) && retryAfter > 0
            ? retryAfter * 1000
            : 1000 * 2 ** yritys;

        await new Promise((resolve) => setTimeout(resolve, odotusaika));
        continue;
      }

      if (!vastaus.ok) {
        throw new Error(
          vastaus.status === 429
            ? "Palvelu on liian ruuhkainen. Yritä hetken kuluttua uudelleen."
            : `Tietojen haku epäonnistui (HTTP ${vastaus.status}).`
        );
      }

      return vastaus.json();
    }

    throw new Error("Tietojen haku epäonnistui usean yrityksen jälkeen.");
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
      const url = new URL(`${API_BASE}/products`);
      url.searchParams.set("limit", "6");
      url.searchParams.set("customer", ASIAKASNUMERO);

      if (seuraavaSivu) {
        url.searchParams.set("next", seuraavaSivu);
      }

      const data = await haeJson(url.toString());
      const uudetTuotteet = Array.isArray(data.items) ? data.items : [];

      tuotteet.push(...uudetTuotteet);
      seuraavaSivu = data.next || null;
      ensimmäinenLatausTehty = true;

      renderoiTuotteet();

      if (naytaLisaapainike) {
        naytaLisaapainike.hidden = !seuraavaSivu;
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
      if (lataustila) lataustila.textContent = "";
    }
  }

  async function haeAsiakas() {
    if (!asiakastiedot) return;

    try {
      const url = new URL(`${API_BASE}/customer`);
      url.searchParams.set("customer", ASIAKASNUMERO);

      const data = await haeJson(url.toString());
      const customer = data.customer || data;

      asiakastiedot.replaceChildren();

      const otsikko = document.createElement("h3");
      otsikko.textContent = customer.name || "Asiakastiedot";
      asiakastiedot.append(otsikko);

      if (typeof customer.openingHours === "string") {
        const aukioloajat = document.createElement("p");
        aukioloajat.textContent = `Aukioloajat: ${customer.openingHours}`;
        asiakastiedot.append(aukioloajat);
      }
    } catch (virhe) {
      asiakastiedot.textContent =
        virhe instanceof Error
          ? `Asiakastietojen haku epäonnistui: ${virhe.message}`
          : "Asiakastietojen haku epäonnistui.";
    }
  }

  haku?.addEventListener("input", renderoiTuotteet);
  naytaLisaapainike?.addEventListener("click", haeTuotteet);

  haeTuotteet();
  haeAsiakas();
}