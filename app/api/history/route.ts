import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const DB_PATH = path.join(process.cwd(), 'db.json');

function getDb() {
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify({ history: [] }));
  }
  try {
    const data = fs.readFileSync(DB_PATH, 'utf-8');
    return JSON.parse(data);
  } catch (e) {
    return { history: [] };
  }
}

function saveDb(data: any) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

export async function GET() {
  const db = getDb();
  return NextResponse.json(db.history || []);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const db = getDb();
    
    const newItem = {
      id: Date.now().toString(),
      timestamp: new Date().toISOString(),
      ...body
    };

    if (!db.history) db.history = [];
    db.history.unshift(newItem);
    
    if (db.history.length > 50) {
      db.history = db.history.slice(0, 50);
    }

    saveDb(db);
    return NextResponse.json(newItem);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, basePath, arrayFilter, tableName, exportFormat, fields } = body;
    if (!id) {
      return NextResponse.json({ error: "Missing item ID" }, { status: 400 });
    }

    const db = getDb();
    if (!db.history) db.history = [];

    const index = db.history.findIndex((item: any) => item.id === id);
    if (index !== -1) {
      db.history[index] = {
        ...db.history[index],
        basePath,
        arrayFilter,
        tableName,
        exportFormat,
        fields
      };
      saveDb(db);
      return NextResponse.json(db.history[index]);
    } else {
      return NextResponse.json({ error: "History item not found" }, { status: 404 });
    }
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}


export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const db = getDb();

    if (id) {
      db.history = (db.history || []).filter((item: any) => item.id !== id);
    } else {
      db.history = [];
    }

    saveDb(db);
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
