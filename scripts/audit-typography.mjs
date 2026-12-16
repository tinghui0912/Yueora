#!/usr/bin/env node
import path from 'node:path';
import { scanDirectory, classifyTypographyScope } from './lib/typography-scanner.mjs';

const targetFilter = process.argv[2] || null;
const pagesDir = path.resolve('src/pages');
const componentsDir = path.resolve('src/components');

const pageScan = scanDirectory(pagesDir, targetFilter);
const componentScan = scanDirectory(componentsDir, targetFilter);

const discoveredCount = pageScan.discoveredCount + componentScan.discoveredCount;
const scannedCount = pageScan.scannedCount + componentScan.scannedCount;
const results = [...pageScan.results, ...componentScan.results];

const scopeBuckets = {
  'page-consumer': { files: 0, raw: 0, redundant: 0, leading: 0, dynamic: 0, semantic: 0, exceptions: 0 },
  'component-consumer': { files: 0, raw: 0, redundant: 0, leading: 0, dynamic: 0, semantic: 0, exceptions: 0 },
  'primitive-owner': { files: 0, raw: 0, redundant: 0, leading: 0, dynamic: 0, semantic: 0, exceptions: 0 },
  'visual-mockup': { files: 0, raw: 0, redundant: 0, leading: 0, dynamic: 0, semantic: 0, exceptions: 0 },
};

let totalRaw = 0;
let totalSemantic = 0;
let totalRedundant = 0;
let totalLeading = 0;
let totalDynamic = 0;
const allExceptions = [];

let filesWithSemantic = 0;
let filesWithRaw = 0;
let filesWithExceptions = 0;

const fileRows = [];

for (const res of results) {
  if (res.error) {
    console.error(`Error in ${res.filePath}: ${res.error}`);
    continue;
  }

  const scope = classifyTypographyScope(res.filePath);
  const bucket = scopeBuckets[scope];
  const rawCount = res.rawFindings.length;
  const semCount = res.semanticUsages.length;
  const redCount = res.redundantUsages.length;
  const leadCount = res.leadingOverrides.length;
  const dynCount = (res.dynamicFindings || []).length;
  const excCount = res.explicitExceptions.length;

  bucket.files += 1;
  bucket.raw += rawCount;
  bucket.redundant += redCount;
  bucket.leading += leadCount;
  bucket.dynamic += dynCount;
  bucket.semantic += semCount;
  bucket.exceptions += excCount;

  totalRaw += rawCount;
  totalSemantic += semCount;
  totalRedundant += redCount;
  totalLeading += leadCount;
  totalDynamic += dynCount;

  if (semCount > 0) filesWithSemantic++;
  if (rawCount > 0) filesWithRaw++;
  if (excCount > 0) filesWithExceptions++;

  res.explicitExceptions.forEach((e) => allExceptions.push({ ...e, scope }));

  if (rawCount > 0 || redCount > 0 || leadCount > 0 || dynCount > 0 || targetFilter) {
    fileRows.push({
      scope,
      file: res.filePath.replace(/^src\//, ''),
      raw: rawCount,
      semantic: semCount,
      redundant: redCount,
      leading: leadCount,
      dynamic: dynCount,
      exceptions: excCount,
    });
  }

  // Print line details if a specific file was targeted
  if (targetFilter) {
    res.rawFindings.forEach((f) => {
      console.log(`[${res.filePath}:${f.line}] (${scope}) RAW: [${f.matched}] ${f.message}`);
    });
    res.redundantUsages.forEach((f) => {
      console.log(`[${res.filePath}:${f.line}] (${scope}) REDUNDANT: [${f.matched}] ${f.message}`);
    });
    res.leadingOverrides.forEach((f) => {
      console.log(`[${res.filePath}:${f.line}] (${scope}) LEADING OVERRIDE: [${f.matched}] ${f.message}`);
    });
    (res.dynamicFindings || []).forEach((f) => {
      console.log(`[${res.filePath}:${f.line}] (${scope}) DYNAMIC UNANALYZABLE: [${f.matched}] ${f.message}`);
    });
  }
}

fileRows.sort((a, b) => (b.raw + b.redundant + b.leading + b.dynamic) - (a.raw + a.redundant + a.leading + a.dynamic));

console.log('--- YUEORA TYPOGRAPHY AUDIT REPORT (FULL CODEBASE) ---');
console.log(`Files discovered (src/pages + src/components): ${discoveredCount} (${pageScan.discoveredCount} pages + ${componentScan.discoveredCount} components)`);
console.log(`Files scanned:                                 ${scannedCount}`);
console.log(`Files with semantic typography:                ${filesWithSemantic}`);
console.log(`Files with raw typography findings:            ${filesWithRaw}`);
console.log(`Files with redundant style overrides:          ${fileRows.filter((r) => r.redundant > 0 || r.leading > 0).length}`);
console.log(`Files with unanalyzable dynamic expressions:   ${fileRows.filter((r) => r.dynamic > 0).length}`);
console.log(`Files with explicit typography exceptions:     ${filesWithExceptions}`);
console.log('------------------------------------------------------');
console.log(`Total Semantic type-* Usages:                  ${totalSemantic}`);
console.log(`Page Consumer Findings (raw/red/lead/dyn):     ${scopeBuckets['page-consumer'].raw} / ${scopeBuckets['page-consumer'].redundant} / ${scopeBuckets['page-consumer'].leading} / ${scopeBuckets['page-consumer'].dynamic}`);
console.log(`Shared Component Consumer Findings:            ${scopeBuckets['component-consumer'].raw} / ${scopeBuckets['component-consumer'].redundant} / ${scopeBuckets['component-consumer'].leading} / ${scopeBuckets['component-consumer'].dynamic}`);
console.log(`Canonical Primitive Owner Findings (allowed):  ${scopeBuckets['primitive-owner'].raw} / ${scopeBuckets['primitive-owner'].redundant} / ${scopeBuckets['primitive-owner'].leading} / ${scopeBuckets['primitive-owner'].dynamic}`);
console.log(`Visual Mockup / Preview Findings (allowed):    ${scopeBuckets['visual-mockup'].raw} / ${scopeBuckets['visual-mockup'].redundant} / ${scopeBuckets['visual-mockup'].leading} / ${scopeBuckets['visual-mockup'].dynamic}`);
console.log(`Total Unanalyzable Dynamic Expressions:        ${totalDynamic}`);
console.log(`Total Unique Explicit ds-allow Exceptions:     ${allExceptions.length}\n`);

console.log('Scope Breakdown:');
console.table(scopeBuckets);

if (fileRows.length > 0) {
  console.log('Files with Typography Findings or Overrides:');
  console.table(fileRows);
}

if (allExceptions.length > 0 && !targetFilter) {
  console.log('Unique Explicit ds-allow Exceptions:');
  console.table(
    allExceptions.map((e) => ({
      scope: e.scope,
      file: e.file.replace(/^src\//, ''),
      line: e.line,
      reason: e.reason,
      trivial: e.isTrivial ? 'YES (BANNED)' : 'NO',
    }))
  );
}
