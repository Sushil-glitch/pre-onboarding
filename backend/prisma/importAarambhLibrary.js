const { PrismaClient } = require('@prisma/client');
const data = require('./aarambhImportData.json');

const prisma = new PrismaClient();

async function importAarambhLibrary() {
  const folderIdBySource = new Map();

  // Pass 1: upsert all folders without parent link
  for (const f of data.folders) {
    const row = await prisma.libraryFolder.upsert({
      where: { sourceId: f.sourceId },
      update: {
        name: f.name,
        description: f.description,
        color: f.color,
        orderIndex: f.orderIndex,
      },
      create: {
        sourceId: f.sourceId,
        name: f.name,
        description: f.description,
        color: f.color,
        orderIndex: f.orderIndex,
      },
    });
    folderIdBySource.set(f.sourceId, row.id);
  }

  // Pass 2: link parent-child hierarchy safely
  for (const f of data.folders) {
    if (!f.parentSourceId) continue;
    const parentId = folderIdBySource.get(f.parentSourceId);
    const id = folderIdBySource.get(f.sourceId);
    if (parentId && id) {
      await prisma.libraryFolder.update({
        where: { id },
        data: { parentId },
      });
    }
  }

  // Pass 3: upsert all files idempotently (never duplicates on re-run)
  let importedFiles = 0;
  for (const item of data.files) {
    const folderId = folderIdBySource.get(item.folderSourceId);
    if (!folderId || !item.fileUrl) continue;
    await prisma.libraryFile.upsert({
      where: { sourceId: item.sourceId },
      update: {
        folderId,
        title: item.title,
        description: item.description,
        type: item.type,
        fileSize: Number.isFinite(item.fileSize) ? Math.min(item.fileSize, 2147483647) : 0,
        orderIndex: item.orderIndex,
        isPublished: item.isPublished,
        taskText: item.taskText,
      },
      create: {
        sourceId: item.sourceId,
        folderId,
        title: item.title,
        description: item.description,
        type: item.type,
        fileUrl: item.fileUrl,
        fileSize: Number.isFinite(item.fileSize) ? Math.min(item.fileSize, 2147483647) : 0,
        orderIndex: item.orderIndex,
        isPublished: item.isPublished,
        taskText: item.taskText,
      },
    });
    importedFiles++;
  }

  console.log(`Imported Aarambh SOP & File Library: ${data.folders.length} folders, ${importedFiles} files (idempotent).`);
  return { folders: data.folders.length, files: importedFiles };
}

if (require.main === module) {
  importAarambhLibrary()
    .catch((e) => {
      console.error('Aarambh library import error:', e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

module.exports = { importAarambhLibrary };
