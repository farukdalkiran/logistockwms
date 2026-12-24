import "server-only";

import dataset from "@/data/postal-codes.json";
import { buildPostalIndex, matchPostal, searchPostal, type AddressInput, type PostalDataset, type PostalIndex } from "@/lib/postal-match";

const postalData = dataset as unknown as PostalDataset;

/** Resmî liste sunucuda bir kez dizinlenir, sonraki istekler bellekten yanıtlanır. */
let cached: PostalIndex | null = null;
const getIndex = () => (cached ??= buildPostalIndex(postalData));

export const postalInfo = { date: postalData.date, count: postalData.count };

export const matchAddress = (address: AddressInput) => matchPostal(getIndex(), address);

export const findPostalCodes = (query: string, province?: string, district?: string) =>
  searchPostal(getIndex(), query, { province, district }, query.trim() ? 60 : 800);

export const postalRegions = () =>
  postalData.provinces.map(([, province, districts]) => ({
    province,
    districts: districts.map(([district]) => district),
  }));
