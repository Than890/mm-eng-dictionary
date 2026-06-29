import { NextRequest, NextResponse } from 'next/server';
import { queryDictionary } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');

    if (!query || !query.trim()) {
      return NextResponse.json({ results: [] });
    }

    const results = await queryDictionary(query);
    return NextResponse.json({ results });
  } catch (error: any) {
    console.error('Search API Error:', error);
    return NextResponse.json(
      { error: 'An error occurred during search: ' + error.message },
      { status: 500 }
    );
  }
}
