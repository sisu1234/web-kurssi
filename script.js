const haku = document.querySelector("#haku");
const hakutulos = document.querySelector("#hakutulos");
const listanSisalto = document.querySelector("main dl");
const TALLENNUSAVAIN = "lapuanLepakotIlmoittautuminen";

if (haku && hakutulos && listanSisalto) {
  const kohdat = [...listanSisalto.querySelectorAll("dt, dd")];

  try {
    haku.value = localStorage.getItem(`${TALLENNUSAVAIN}-haku`) || "";
  } catch {
    // localStorage ei ole käytettävissä.
  }

  function suodataLista() {
    const hakusana = haku.value.trim().toLocaleLowerCase("fi");
    let osumia = 0;

    kohdat.forEach((kohta) => {
      const loytyy = kohta.textContent
        .toLocaleLowerCase("fi")
        .includes(hakusana);

      kohta.hidden = !loytyy;
      if (loytyy) osumia++;
    });

    hakutulos.textContent = hakusana
      ? `Näytetään ${osumia} hakutulosta.`
      : `Näytetään kaikki ${kohdat.length} kohtaa.`;

    try {
      localStorage.setItem(`${TALLENNUSAVAIN}-haku`, haku.value);
    } catch {
      // localStorage ei ole käytettävissä.
    }
  }

  haku.addEventListener("input", suodataLista);
  suodataLista();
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
      onnistuminen.textContent = "Ilmoittautuminen on valmis lähetettäväksi.";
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
  popoverSisalto.setAttribute("popover", "auto");
  popoverPainike.setAttribute("aria-controls", "popover-sisalto");
  popoverPainike.setAttribute("aria-expanded", "false");

  popoverPainike.addEventListener("click", () => {
    if (popoverSisalto.matches(":popover-open")) {
      popoverSisalto.hidePopover();
      popoverPainike.setAttribute("aria-expanded", "false");
    } else {
      popoverSisalto.showPopover();
      popoverPainike.setAttribute("aria-expanded", "true");
    }
  });

  popoverSisalto.addEventListener("toggle", (tapahtuma) => {
    const avoinna = tapahtuma.newState === "open";
    popoverPainike.setAttribute("aria-expanded", String(avoinna));
  });

  popoverSisalto.addEventListener("keydown", (tapahtuma) => {
    if (tapahtuma.key === "Escape") {
      popoverSisalto.hidePopover();
      popoverPainike.focus();
    }
  });
}