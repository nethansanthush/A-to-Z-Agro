import {
  getCanonicalProvince,
  getCanonicalDistrict,
  getDistrictsForProvince,
  getProvinceForDistrict,
  getCanonicalDsDivision,
  getMatchingDsValuesForFilter,
} from '../data/sriLankaLocations.js';

/**
 * Filter an array of profile rows by the strict Sri Lanka administrative hierarchy:
 * Province -> District -> DS Division -> Town (village).
 * Enforces invalid-combination rejection (e.g., Western Province + Kandy returns []).
 */
export function filterProfilesByLocationHierarchy(
  profiles = [],
  { province = '', district = '', ds = '', town = '' } = {}
) {
  const cleanProvince = String(province || '').trim();
  const cleanDistrict = String(district || '').trim();
  const cleanDs = String(ds || '').trim();
  const cleanTown = String(town || '').trim();

  let canonicalProvince = '';
  if (cleanProvince) {
    canonicalProvince = getCanonicalProvince(cleanProvince);
    if (!canonicalProvince) return [];
  }

  let canonicalDistrict = '';
  if (cleanDistrict) {
    canonicalDistrict = getCanonicalDistrict(cleanDistrict);
    if (!canonicalDistrict) return [];
    if (canonicalProvince && getProvinceForDistrict(canonicalDistrict) !== canonicalProvince) {
      return [];
    }
  }

  const allowedDistrictSet = canonicalDistrict
    ? new Set([canonicalDistrict.toLowerCase()])
    : canonicalProvince
    ? new Set(getDistrictsForProvince(canonicalProvince).map((d) => d.toLowerCase()))
    : null;

  let dsMatchSet = null;
  let dsPartialFallback = '';
  if (cleanDs) {
    if (canonicalDistrict) {
      const validDs = getCanonicalDsDivision(canonicalDistrict, cleanDs);
      if (!validDs) return [];
      dsMatchSet = new Set(getMatchingDsValuesForFilter(canonicalDistrict, validDs));
    } else {
      dsPartialFallback = cleanDs.toLowerCase();
    }
  }

  const townLower = cleanTown.toLowerCase();

  return profiles.filter((p) => {
    const pDist = String(p.district || '').trim().toLowerCase();
    if (allowedDistrictSet && !allowedDistrictSet.has(pDist)) {
      return false;
    }

    if (dsMatchSet) {
      const pDs = String(p.divisional_secretariat || '').trim().toLowerCase();
      if (!dsMatchSet.has(pDs)) return false;
    } else if (dsPartialFallback) {
      const pDs = String(p.divisional_secretariat || '').trim().toLowerCase();
      const canonicalOfProfile = getCanonicalDsDivision(p.district, p.divisional_secretariat).toLowerCase();
      if (!pDs.includes(dsPartialFallback) && !canonicalOfProfile.includes(dsPartialFallback)) {
        return false;
      }
    }

    if (townLower) {
      const pTown = String(p.village || '').trim().toLowerCase();
      if (pTown !== townLower) return false;
    }

    return true;
  });
}

/**
 * Build a verified Town/Locality lookup keyed by `${canonicalDistrict}::${canonicalDs}`
 * without fabricating unverified towns.
 */
export function buildTownsByDsLookup(approvedProfiles = [], extraTownRows = []) {
  const bucketMap = new Map();

  const addTown = (district, ds, townName) => {
    const canonDist = getCanonicalDistrict(district);
    const canonDs = getCanonicalDsDivision(canonDist, ds);
    const cleanTown = String(townName || '').trim();
    if (!canonDist || !canonDs || !cleanTown) return;

    const key = `${canonDist}::${canonDs}`;
    if (!bucketMap.has(key)) bucketMap.set(key, new Map());
    const inner = bucketMap.get(key);
    const lower = cleanTown.toLowerCase();
    // Prefer capitalized form over all-lowercase if both exist
    const existing = inner.get(lower);
    if (!existing || (existing === lower && cleanTown !== lower)) {
      inner.set(lower, cleanTown);
    }
  };

  for (const row of extraTownRows) {
    if (row.is_verified === false || row.is_verified === 0) continue;
    addTown(row.district, row.ds_division, row.town_name);
  }

  for (const p of approvedProfiles) {
    addTown(p.district, p.divisional_secretariat, p.village);
  }

  const out = {};
  for (const [key, map] of bucketMap.entries()) {
    out[key] = Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }
  return out;
}
