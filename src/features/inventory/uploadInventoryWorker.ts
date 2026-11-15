import type { DrugCardEntry } from './uploadInventoryHandler';
import {
  extractDosageForms,
  findBestDrugCardMatch,
  getFirstSector,
  isUnitOneDosageForm,
  moveQuantityToEnd,
  normalizeArabicText,
  normalizeDrugNameForLookup
} from './uploadInventoryHandler';

type ExcelRow = (string | number | boolean | null)[];

type WorkerRequest = {
  chunkIndex: number;
  rows: ExcelRow[];
  a_nameIndex: number;
  e_nameIndex: number;
  dosageFormIndex: number;
  unitsIndex: number;
  activeIndex?: number;
  drugCardByFirstChar: Record<string, DrugCardEntry[]>;
  drugCardByEnglishName: Map<string, DrugCardEntry>;
  drugCardByArabicName: Map<string, DrugCardEntry>;
};

type WorkerResponse = {
  chunkIndex: number;
  rows: ExcelRow[];
};

const isEmptyNameCell = (value: ExcelRow[number] | undefined): boolean => {
  return value === null || value === undefined || value.toString().trim() === '';
};

const processChunk = (request: WorkerRequest): WorkerResponse => {
  const processedRows = request.rows.map(row => {
    if (!row || row.length === 0) {
      return row;
    }

    const aName = request.a_nameIndex !== -1 ? row[request.a_nameIndex]?.toString().trim() : '';
    const eName = request.e_nameIndex !== -1 ? row[request.e_nameIndex]?.toString().trim() : '';
    const searchName = aName || eName;
    const searchLanguage = aName ? 'arabic' : 'english';

    if (!aName && eName && request.a_nameIndex !== -1) {
      const matchedDrug = request.drugCardByEnglishName.get(normalizeDrugNameForLookup(eName));
      if (matchedDrug?.a_name) row[request.a_nameIndex] = matchedDrug.a_name;
    } else if (!eName && aName && request.e_nameIndex !== -1) {
      const matchedDrug = request.drugCardByArabicName.get(normalizeDrugNameForLookup(aName));
      if (matchedDrug?.e_name) row[request.e_nameIndex] = matchedDrug.e_name;
    }

    if (!searchName) {
      row[request.dosageFormIndex] = null;
      row[request.unitsIndex] = null;
      return row;
    }

    const rawSearchName = moveQuantityToEnd(searchName);
    const normalizedSearchName = normalizeArabicText(rawSearchName);
    const rawFirstSector = getFirstSector(rawSearchName);
    const normalizedFirstSector = normalizeArabicText(rawFirstSector);
    const searchDosageForms = extractDosageForms(rawSearchName);
    const firstChar = normalizedFirstSector.charAt(0);
    const filteredDrugCardData = request.drugCardByFirstChar[firstChar] || [];

    const { matchedDrug, matchedDosageForm, confidence } = findBestDrugCardMatch(
      filteredDrugCardData,
      normalizedFirstSector,
      normalizedSearchName,
      searchDosageForms,
      searchLanguage
    );

    if (matchedDrug && confidence >= 0.8) {
      const selectedDosageForm = matchedDosageForm || matchedDrug.dosage_form || null;
      const selectedUnitOne = selectedDosageForm ? isUnitOneDosageForm(selectedDosageForm) : false;
      const selectedAName = matchedDrug.a_name || null;
      const selectedEName = matchedDrug.e_name || null;

      row[request.dosageFormIndex] = selectedDosageForm;
      row[request.unitsIndex] = selectedUnitOne ? 1 : matchedDrug.units ?? null;
      if (request.a_nameIndex !== -1 && isEmptyNameCell(row[request.a_nameIndex])) {
        row[request.a_nameIndex] = selectedAName;
      }
      if (request.e_nameIndex !== -1 && isEmptyNameCell(row[request.e_nameIndex])) {
        row[request.e_nameIndex] = selectedEName;
      }
      if (typeof request.activeIndex === 'number') {
        row[request.activeIndex] = matchedDrug.active ?? null;
      }
    } else {
      row[request.dosageFormIndex] = null;
      row[request.unitsIndex] = null;
      if (typeof request.activeIndex === 'number') {
        row[request.activeIndex] = null;
      }
    }

    return row;
  });

  return {
    chunkIndex: request.chunkIndex,
    rows: processedRows
  };
};

self.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  const result = processChunk(event.data);
  self.postMessage(result);
});
