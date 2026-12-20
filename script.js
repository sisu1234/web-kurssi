const LISTA_AVAIN = "lapuanLepakot-listaus";
const TALLENNUSAVAIN = "lapuanLepakotIlmoittautuminen";

const haku = document.querySelector("#haku");
const jarjestys = document.querySelector("#jarjestys");
const hakutulos = document.querySelector("#hakutulos");
const ottelulista = document.querySelector("#ottelulista");

if (haku && jarjestys && hakutulos && ottelulista) {
  const ottelut = [...ottelulista.querySelectorAll("li")];

  try {
    const tallennetut = JSON.parse(localStorage.getItem(LISTA_AVAIN) || "{}");
    haku.value = tallennetut.haku || "";
    jarjestys.value = tallennetut.jarjestys || "paivamaara";
  } catch {
    // Tallennettua asetusta ei ole tai localStorage ei ole käytettävissä.
  }

  function paivitaLista() {
    const hakusana = haku.value.trim().toLocaleLowerCase("fi");
    const kentta = jarjestys.value;

    ottelut.sort((a, b) => {
      return a.dataset[kentta].localeCompare(b.dataset[kentta], "fi");
    });

    let osumia = 0;

    ottelut.forEach((ottelu) => {
      const loytyy = ottelu.textContent
        .toLocaleLowerCase("fi")
        .includes(hakusana);

      ottelu.hidden = !loytyy;
      if (loytyy) osumia++;
      ottelulista.append(ottelu);
    });


    hakutulos.textContent = hakusana
      ? `Näytetään ${osumia} / ${ottelut.length} ottelua.`
      : `Näytetään kaikki ${osumia} ottelua.`;

    try {
      localStorage.setItem(
        LISTA_AVAIN,
        JSON.stringify({ haku: haku.value, jarjestys: jarjestys.value })
      );
    } catch {
      // localStorage ei ole käytettävissä.
    }
  }

  haku.addEventListener("input", paivitaLista);
  jarjestys.addEventListener("change", paivitaLista);
  paivitaLista();
}

const lomake = document.querySelector("#ilmoittautuminen");

if (lomake) {
  const kentat = [
    ...lomake.querySelectorAll("input[required], select[required], textarea[required]"),
  ];
  const onnistuminen = document.querySelector("#onnistuminen");

  kentat.forEach((kentta, indeksi) => {
    // Varmista, että kentällä on yksilöllinen id.
    if (!kentta.id) kentta.id = `ilmoittautumiskentta-${indeksi + 1}`;

    const virheId = `${kentta.id}-virhe`;
    let virheTeksti = document.getElementById(virheId);

    if (!virheTeksti) {
      virheTeksti = document.createElement("span");
      virheTeksti.id = virheId;
      virheTeksti.className = "kenttavirhe";
      virheTeksti.hidden = true;
      kentta.insertAdjacentElement("afterend", virheTeksti);
    }

    const aiemmatKuvaukset = (kentta.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter(Boolean);

    if (!aiemmatKuvaukset.includes(virheId)) {
      kentta.setAttribute(
        "aria-describedby",
        [...aiemmatKuvaukset, virheId].join(" ")
      );
    }
  });

  function naytaVirhe(kentta) {
    const virheTeksti = document.getElementById(`${kentta.id}-virhe`);
    if (!virheTeksti) return;

    if (kentta.validity.valueMissing) {
      virheTeksti.textContent = "Tämä kenttä on pakollinen.";
    } else if (kentta.validity.typeMismatch) {
      virheTeksti.textContent = "Tarkista, että tieto on oikeassa muodossa.";
    } else {
      virheTeksti.textContent = kentta.validationMessage;
    }

    virheTeksti.hidden = false;
    kentta.setAttribute("aria-invalid", "true");
  }

  function poistaVirhe(kentta) {
    const virheTeksti = document.getElementById(`${kentta.id}-virhe`);
    if (virheTeksti) {
      virheTeksti.textContent = "";
      virheTeksti.hidden = true;
    }
    kentta.removeAttribute("aria-invalid");
  }

  function tallennaTiedot() {
    const tiedot = Object.fromEntries(
      kentat.map((kentta) => [kentta.name, kentta.value])
    );

    try {
      localStorage.setItem(TALLENNUSAVAIN, JSON.stringify(tiedot));
    } catch {
      // localStorage ei ole käytettävissä.
    }
  }

  try {
    const tallennetutTiedot = JSON.parse(
      localStorage.getItem(TALLENNUSAVAIN) || "{}"
    );

    kentat.forEach((kentta) => {
      if (kentta.name && tallennetutTiedot[kentta.name] !== undefined) {
        kentta.value = tallennetutTiedot[kentta.name];
      }
    });
  } catch {
    // Tallennettu tieto puuttuu tai ei ole kelvollista JSON-muotoa.
  }

  kentat.forEach((kentta) => {
    kentta.addEventListener("input", () => {
      if (kentta.validity.valid) poistaVirhe(kentta);
      tallennaTiedot();
    });

    kentta.addEventListener("change", () => {
      if (kentta.validity.valid) poistaVirhe(kentta);
      tallennaTiedot();
    });
  });

  lomake.addEventListener("submit", (tapahtuma) => {
    tapahtuma.preventDefault();

    if (onnistuminen) onnistuminen.textContent = "";

    const virheellinenKentta = kentat.find(
      (kentta) => !kentta.validity.valid
    );

    if (virheellinenKentta) {
      kentat.forEach((kentta) => {
        if (kentta.validity.valid) poistaVirhe(kentta);
        else naytaVirhe(kentta);
      });

      virheellinenKentta.focus();
      return;
    }

    kentat.forEach(poistaVirhe);

    if (onnistuminen) {
      onnistuminen.textContent = 
        "Tiedot tarkistettiin tässä selaimessa. Niitä ei lähetetty.";
    }

    lomake.reset();

    try {
      localStorage.removeItem(TALLENNUSAVAIN);
    } catch {
      // localStorage ei ole käytettävissä.
    }
  });
}

const popoverPainike = document.querySelector("#popover-painike");
const popoverSisalto = document.querySelector("#popover-sisalto");

if (popoverPainike && popoverSisalto) {
  popoverPainike.addEventListener("click", () => {
    if (popoverSisalto.matches(":popover-open")) {
      popoverSisalto.hidePopover();
    } else {
      popoverSisalto.showPopover();
    }
  });

  popoverSisalto.addEventListener("toggle", (tapahtuma) => {
    popoverPainike.setAttribute(
      "aria-expanded",
      String(tapahtuma.newState === "open")
    );
  });
}