import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { inventoryAPI } from '../../api/inventoryAPI';
import UploadInventoryWorker from './uploadInventoryWorker?worker';
// import { googleDriveAPI } from '../../api/googleDriveAPI';
import { Button } from '../../components/ui/Button';
// import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../context/ToastContext';
import type { DrugCardEntry } from './uploadInventoryHandler';
import {
  createDrugCardNameIndexes,
  groupDrugCardByFirstChar,
  normalizeDrugCardData
} from './uploadInventoryHandler';
import { usePharmacy } from '../../context/PharamcyContext';
import { useLanguage } from '../../context/LanguageContext';

export const UploadInventory: React.FC = () => {
  const [status, setStatus] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  // const [showModal, setShowModal] = useState(false);
  const [chunksCount, setChunksCount] = useState(0);
  const [progressStep, setProgressStep] = useState(0);
  const [disabledUploadingButton, setDisabledUploadingButton] = useState(true);
  const [processedRows, setProcessedRows] = useState<(string | number | boolean | null)[][]>([]);
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const { showToast } = useToast();
  const { pharmacy } = usePharmacy();
  const { t } = useLanguage();

  // console.log("pharmacy",pharmacy);
  
  // Load DrugCard data from local file
  type ExcelRow = (string | number | boolean | null)[];

  const loadDrugCardData = async (): Promise<DrugCardEntry[]> => {
    try {
      return await inventoryAPI.getDrugCardData();
    } catch (error) {
      console.warn('Failed to load DrugCard data:', error);
      showToast(t('inventory.loadDrugCardFailed'), 'error');
      return [];
    }
  };

  const processRowsWithWorkers = async (
    rows: ExcelRow[],
    a_nameIndex: number,
    e_nameIndex: number,
    dosageFormIndex: number,
    unitsIndex: number,
    activeIndex: number,
    drugCardByFirstChar: Record<string, DrugCardEntry[]>,
    drugCardByEnglishName: Map<string, DrugCardEntry>,
    drugCardByArabicName: Map<string, DrugCardEntry>
  ): Promise<ExcelRow[]> => {
    if (rows.length === 0) {
      return rows;
    }

    const cpuCount = navigator.hardwareConcurrency || 4;
    const workerCount = Math.min(cpuCount, rows.length);
    const chunkSize = Math.ceil(rows.length / workerCount);
    setChunksCount(workerCount);
    // const workerUrl = new URL('./uploadInventoryWorker.ts', import.meta.url);

    const chunkPromises: Promise<{ chunkIndex: number; rows: ExcelRow[] }>[] = [];

    for (let chunkIndex = 0; chunkIndex < workerCount; chunkIndex += 1) {
      const start = chunkIndex * chunkSize;
      if (start >= rows.length) break;

      const chunkRows = rows.slice(start, Math.min(start + chunkSize, rows.length));
      const worker = new UploadInventoryWorker();

      const promise = new Promise<{ chunkIndex: number; rows: ExcelRow[] }>((resolve, reject) => {
        const cleanup = () => {
          worker.removeEventListener('message', handleMessage);
          worker.removeEventListener('error', handleError);
          worker.terminate();
        };

        const handleMessage = (event: MessageEvent<{ chunkIndex: number; rows: ExcelRow[] }>) => {
          cleanup();
          // update progress when a chunk is finished
          setProgressStep(prev => prev + 1);
          resolve(event.data);
        };

        const handleError = (event: ErrorEvent) => {
          cleanup();
          reject(event.error || new Error(event.message));
        };

        worker.addEventListener('message', handleMessage);
        worker.addEventListener('error', handleError);

        worker.postMessage({
          chunkIndex,
          rows: chunkRows,
          a_nameIndex,
          e_nameIndex,
          dosageFormIndex,
          unitsIndex,
          activeIndex,
          drugCardByFirstChar,
          drugCardByEnglishName,
          drugCardByArabicName
        });
      });
      chunkPromises.push(promise);
    }

    const chunkResults = await Promise.all(chunkPromises);
    const orderedRows = chunkResults
      .sort((a, b) => a.chunkIndex - b.chunkIndex)
      .flatMap(result => result.rows);

    rows.length = 0;
    for (const row of orderedRows) {
      rows.push(row);
    }
    return rows;
  };

  const processIncompleteRowsWithAI = async (
    rows: ExcelRow[],
    aNameIndex: number,
    eNameIndex: number,
    dosageFormIndex: number,
    unitsIndex: number,
    activeIndex: number,
    codeIndex: number,
  ): Promise<void> => {
    const isEmpty = (value: ExcelRow[number] | undefined) => (
      value === null || value === undefined || value.toString().trim() === ''
    );
    const incompleteItems = rows.flatMap((row, index) => {
      const arName = isEmpty(row[aNameIndex]) ? null : String(row[aNameIndex]).trim();
      const enName = isEmpty(row[eNameIndex]) ? null : String(row[eNameIndex]).trim();
      if ((!arName && !enName) || (!isEmpty(row[aNameIndex])
        && !isEmpty(row[eNameIndex])
        && !isEmpty(row[dosageFormIndex])
        && !isEmpty(row[unitsIndex])
        && !isEmpty(row[activeIndex]))) {
        return [];
      }

      return [{
        row,
        item: {
          index,
          drug_code: codeIndex < 0 || isEmpty(row[codeIndex]) ? null : String(row[codeIndex]).trim(),
          ar_name: arName,
          en_name: enName,
          dosage_form: isEmpty(row[dosageFormIndex]) ? null : String(row[dosageFormIndex]).trim(),
          units_count: isEmpty(row[unitsIndex])
            ? null
            : typeof row[unitsIndex] === 'number' || typeof row[unitsIndex] === 'string'
              ? row[unitsIndex]
              : null,
          active_material: isEmpty(row[activeIndex]) ? null : String(row[activeIndex]).trim(),
        },
      }];
    });

    if (incompleteItems.length === 0) return;
    const batchSize = 50;
    const maxConcurrentBatches = 4;
    const totalBatches = Math.ceil(incompleteItems.length / batchSize);
    setChunksCount(totalBatches);
    setProgressStep(0);
    const rowsByIndex = new Map(incompleteItems.map(({ row, item }) => [item.index, row]));
    for (let start = 0; start < incompleteItems.length; start += batchSize * maxConcurrentBatches) {
      const batches = Array.from({ length: maxConcurrentBatches }, (_, index) =>
        incompleteItems.slice(start + index * batchSize, start + (index + 1) * batchSize),
      ).filter(batch => batch.length > 0);
      const completedBatches = await Promise.all(batches.map(batch =>
        inventoryAPI.completeMissingItemsWithAI(batch.map(({ item }) => item)),
      ));
      setProgressStep(previous => previous + completedBatches.length);

      for (const results of completedBatches) {
        for (const result of results) {
          const row = rowsByIndex.get(result.index);
          if (!row) throw new Error(`AI completion returned an unexpected row index: ${result.index}`);
          if (isEmpty(row[aNameIndex]) && result.ar_name) row[aNameIndex] = result.ar_name;
          if (isEmpty(row[eNameIndex]) && result.en_name) row[eNameIndex] = result.en_name;
          if (isEmpty(row[dosageFormIndex]) && result.dosage_form) row[dosageFormIndex] = result.dosage_form;
          if (isEmpty(row[unitsIndex]) && result.units_count !== null) row[unitsIndex] = result.units_count;
          if (isEmpty(row[activeIndex]) && result.active_material) row[activeIndex] = result.active_material;
        }
      }
    }
  };

  const validateAndProcessExcelFile = async (file: File): Promise<{ headers: string[], rows: (string | number | boolean | null)[][] }> => {
    try {
      // 1. Check if file is Excel
      const allowedExtensions = ['.xlsx', '.xls'];
      const fileExtension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
      if (!allowedExtensions.includes(fileExtension)) {
        throw new Error(t('inventory.invalidFile'));
      }

      // Read the Excel file
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];

      // Convert to JSON
      const jsonData = XLSX.utils.sheet_to_json(worksheet, {
        header: 1,
        blankrows: false
      }) as (string | number | boolean | null)[][];

      if (jsonData.length === 0) {
        throw new Error(t('inventory.missingRows'));
      }

      // Get headers from first row
      const headers = jsonData[0].map(h =>
        h !== null && h !== undefined
          ? String(h).toLowerCase().trim()
          : ''
      );
      const dataRows = jsonData.slice(1).filter(row =>
        row.some(value =>
          value !== null
          && value !== undefined
          && String(value).trim() !== ''
        )
      );
      if (dataRows.length === 0) {
        throw new Error(t('inventory.missingRows'));
      }

      // 2. Check required columns
      const inventoryExists = await inventoryAPI.getInventoryCountByPharmacyId() > 0;
      const requiredColumns = ['price','quantity']
      .concat(headers.includes('a_name') ? ['a_name'] : [])
      .concat(headers.includes('e_name') ? ['e_name'] : []);

      const missingColumns = requiredColumns.filter(col => !headers.includes(col));

      if (missingColumns.length > 0 || (!headers.includes('a_name') && !headers.includes('e_name')
        && !(inventoryExists && (headers.includes('code') || headers.includes('drug_code'))))) {
        if (missingColumns.length === 0) missingColumns.push('a_name or e_name (or code for existing inventory)');
        throw new Error(`${t('inventory.missingColumns')} ${missingColumns.join(', ')}`);
      }

      // Get column indices
      const nameHeaders = [...headers];
      if (!nameHeaders.includes('a_name')) nameHeaders.push('a_name');
      if (!nameHeaders.includes('e_name')) nameHeaders.push('e_name');

      const a_nameIndex = nameHeaders.indexOf('a_name');
      const e_nameIndex = nameHeaders.indexOf('e_name');

      // 3. Add form_dosage column
      const extendedHeaders = [...nameHeaders];
      const getOrAddColumnIndex = (header: string) => {
        const existingIndex = extendedHeaders.indexOf(header);
        if (existingIndex !== -1) return existingIndex;
        extendedHeaders.push(header);
        return extendedHeaders.length - 1;
      };
      const dosageFormIndex = getOrAddColumnIndex('dosage_form');
      const unitsIndex = getOrAddColumnIndex('units_count');
      const activeIndex = getOrAddColumnIndex('active');
      const codeIndex = headers.includes('drug_code') ? headers.indexOf('drug_code') : headers.indexOf('code');

      // Load DrugCard data for comparison
      const drugCardData = inventoryExists ? [] : await loadDrugCardData();

      if (drugCardData.length === 0) {
        showToast(t('inventory.drugCardWarning'), 'warning');
      }

      // Normalize DrugCard data and group by first character for faster search
      const normalizedDrugCardData = normalizeDrugCardData(drugCardData);
      const { byEnglishName, byArabicName } = createDrugCardNameIndexes(drugCardData);

      // Group drugs by first character for faster lookup
      const drugCardByFirstChar = groupDrugCardByFirstChar(normalizedDrugCardData);
      
      // reset progress UI and run workers
      setProgressStep(0);
      setChunksCount(0);
      
      if (!inventoryExists) {
        await processRowsWithWorkers(
          dataRows,
          a_nameIndex,
          e_nameIndex,
          dosageFormIndex,
          unitsIndex,
          activeIndex,
          drugCardByFirstChar,
          byEnglishName,
          byArabicName
        );
      } else {
        dataRows.forEach(row => row.length = extendedHeaders.length);
      }
      await processIncompleteRowsWithAI(
        dataRows,
        a_nameIndex,
        e_nameIndex,
        dosageFormIndex,
        unitsIndex,
        activeIndex,
        codeIndex,
      );
      // ensure progress bar shows complete
      setProgressStep(prev => Math.max(prev, 0));

      // Store processed data
      const processedData: ExcelRow[] = [extendedHeaders];
      for (const row of dataRows) {
        processedData.push(row);
      }
      setProcessedRows(processedData);
      
      // Show success toast
      showToast(t('inventory.processedSuccess'), 'success');
      // Enable the upload button after successful validation
      setDisabledUploadingButton(false);

      return { headers: extendedHeaders, rows: dataRows };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'File validation failed';
      showToast(message, 'error');
      throw error;
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    setStatus('');

    try {
      // Validate and process the file first
      await validateAndProcessExcelFile(file);
      setOriginalFile(file);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      setStatus(`✗ Processing failed: ${message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Excel file generation removed — not required for backend upload path

  const handleUploadButtonClick = async () => {
    if (!originalFile || processedRows.length === 0) {
      showToast(t('inventory.noFile'), 'error');
      return;
    }

    setIsLoading(true);
    setStatus('');

    try {
      // Create the processed Excel file (omitted — not needed for backend upload)

      // Optionally upload the processed file to Google Drive (kept for reuse)
      // const uploadResult = await uploadExcelFile(excelFile);
      // showToast(`✓ File uploaded to Google Drive: ${uploadResult}`, 'success');

      // Ensure pharmacy is available
      if (!pharmacy || !pharmacy.id) {
        showToast(t('inventory.pharmacyMissing'), 'error');
        return;
      }

      // Prepare JSON rows to send to backend. `processedRows` has header row at index 0.
      const headers = processedRows[0] as string[];
      const dataRows = processedRows.slice(1) as (string | number | boolean | null)[][];
      const rowsObjects = dataRows.map(row => {
        const obj: Record<string, string | number | boolean | null> = {};
        headers.forEach((h, i) => {
          const key = (h || '').toString().toLowerCase().trim();
          obj[key] = row[i] ?? null;
        });
        return obj;
      });

      

      // Sanitize rows to include only fields the backend/DB expects
      const sanitizedRows = rowsObjects.map(r => ({
        ar_name: r.ar_name ?? r.a_name ?? null,
        en_name: r.en_name ?? r.e_name ?? null,
        drug_code: r.drug_code || r.code || null,
        price: r.price !== undefined && r.price !== null ? parseFloat(String(r.price).replace(',', '.')) : null,
        units_count: r.units_count !== undefined && r.units_count !== null ? parseFloat(String(r.units_count).replace(',', '.')) : null,
        quantity: r.quantity !== undefined && r.quantity !== null ? parseFloat(String(r.quantity).replace(',', '.')) : null,
        dosage_form: r.dosage_form ?? null,
        active: r.active ?? null
      }));

      // console.log('Prepared rows for backend:', sanitizedRows);
      // Send processed rows to backend for DB insertion
      const uploadBatchSize = 1000;
      const uploadBatchCount = Math.ceil(sanitizedRows.length / uploadBatchSize);
      setChunksCount(uploadBatchCount);
      setProgressStep(0);
      let inserted = 0;
      let updated = 0;
      let uploadMessage = '';
      for (let start = 0; start < sanitizedRows.length; start += uploadBatchSize) {
        const backendResult = await inventoryAPI.uploadProcessed(
          sanitizedRows.slice(start, start + uploadBatchSize),
          pharmacy.id,
        );
        inserted += backendResult.inserted ?? 0;
        updated += backendResult.updated ?? 0;
        uploadMessage = backendResult.message;
        setProgressStep(previous => previous + 1);
      }
      showToast(
        `${t('inventory.backendSuccess')} ${uploadMessage} (${inserted} inserted, ${updated} updated)`,
        'success',
      );

      // Reset state
      setDisabledUploadingButton(true);
      setOriginalFile(null);
      setProcessedRows([]);

      showToast(t('inventory.uploadSuccess'), 'success');
    } catch (err) {
      // console.log("upload error front",JSON.stringify(err, null, 2));     
      const message = err instanceof Error ? err.message : 'Upload failed';
      setStatus(`✗ Upload failed: ${message}`);
      showToast(message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center">
      

      {/* <Modal
        isOpen={showModal}
        title="Upload Inventory"
        onClose={() => {
          setShowModal(false);
          setStatus('');
        }}
      > */}
        <div className="space-y-4">
          <p className="text-gray-600 dark:text-slate-300">
            {t('inventory.description')}
          </p>
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileSelect}
            disabled={isLoading}
            className="block w-full"
          />
          {isLoading && chunksCount > 0 && (
            <div className="w-full">
              <progress
                className="w-full rounded-full"
                value={progressStep}
                max={chunksCount}
                style={{
                  display: 'block',
                  color: 'white',
                  borderRadius: '9999px',
                  overflow: 'hidden',
                  height: '8px',
                }}
              ></progress>
              <p className="text-xs text-gray-500 mt-2">
                {t("inventory.Processing")}: {Math.round((progressStep / chunksCount) * 100)}%
              </p>
            </div>
          )}
          {status && (
            <p
              className={`text-sm ${
                status.startsWith('✓') ? 'text-green-600' : 'text-red-600'
              }`}
            >
              {status}
            </p>
          )}
        </div>
      {/* </Modal> */}
      {/* {status && (
        <div
          className={`mt-4 p-4 rounded-lg ${
            status.startsWith('✓')
              ? 'bg-green-50 border border-green-200 text-green-700'
              : 'bg-red-50 border border-red-200 text-red-700'
          }`}
        >
          {status}
        </div>
      )} */}
<div className="flex flex-row mx-auto justify-center w-[45%]">
 <Button onClick={handleUploadButtonClick} variant="primary" style={{marginTop:'16px'}} disabled={disabledUploadingButton || isLoading}>
        {t("inventory.uploadInventoryFile")}
      </Button>
</div>
     
    </div>
  );
};
