(function () {
  "use strict";

  // Positions use percentages of the 21617 x 16785 base image. Keeping map content
  // separate from the renderer lets future verified collections be added without
  // changing pan, zoom, filtering or persistence code.
  var verified = window.RDR2VerifiedMapMarkers || { categories: [], markers: [] };
  window.RDR2MapData = {
    version: 5,
    locationName(number, soleGuidePoint) {
      const digits="〇一二三四五六七八九";
      const tens=Math.floor(number/10), ones=number%10;
      const zh=tens ? (tens>1 ? digits[tens] : "")+"十"+(ones ? digits[ones] : "") : digits[ones];
      return {zh:"位置"+zh+(soleGuidePoint ? "・对应攻略图" : ""),
        en:"Location "+number+(soleGuidePoint ? " · guide image" : "")};
    },
    image: {
      width: 21617,
      height: 16785,
      overview: "assets/images/rdr2-map-overview.jpg",
      credit: "Jotrius / J10 Railroad Engineer",
      sourceUrl: "https://www.nexusmods.com/reddeadredemption2/mods/676",
      tiles: {
        root: "assets/map-tiles",
        tileSize: 1024,
        minZoom: 0,
        detailMinZoom: 3,
        maxZoom: 5,
        extension: "jpg"
      }
    },
    categories: verified.categories,
    markers: verified.markers
  };
})();
