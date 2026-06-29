import { NextRequest, NextResponse } from 'next/server';
import { getDBConfig, saveDBConfig, testMySQLConnection, testPostgresConnection, DBConfig } from '@/lib/db';

export async function GET() {
  try {
    const config = getDBConfig();
    // Do not return password to the frontend for security
    const safeConfig = {
      ...config,
      mysqlPassword: config.mysqlPassword ? '********' : '',
      postgresConnectionString: config.postgresConnectionString 
        ? config.postgresConnectionString.replace(/(postgres(?:ql)?:\/\/.*?):(.*?)@/, '$1:********@') 
        : '',
    };
    return NextResponse.json(safeConfig);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as DBConfig;
    
    if (body.type === 'mysql') {
      // Validate configuration parameters
      if (!body.mysqlHost) {
        return NextResponse.json({ success: false, error: 'MySQL Host is required.' }, { status: 400 });
      }
      
      // If client sent placeholder password, keep the saved one
      const existingConfig = getDBConfig();
      if (body.mysqlPassword === '********') {
        body.mysqlPassword = existingConfig.mysqlPassword || '';
      }

      // Test connection
      const isConnected = await testMySQLConnection(body);
      if (!isConnected) {
        return NextResponse.json({
          success: false,
          error: 'Connection failed. Please verify host, port, user, password, and database parameters.'
        });
      }
    } else if (body.type === 'postgres') {
      if (!body.postgresConnectionString) {
        return NextResponse.json({ success: false, error: 'PostgreSQL Connection String is required.' }, { status: 400 });
      }
      
      // If client sent placeholder connection string (where password is masked), keep the saved one
      const existingConfig = getDBConfig();
      if (body.postgresConnectionString.includes(':********@')) {
        body.postgresConnectionString = existingConfig.postgresConnectionString || '';
      }

      // Test connection
      const isConnected = await testPostgresConnection(body);
      if (!isConnected) {
        return NextResponse.json({
          success: false,
          error: 'Connection failed. Please verify PostgreSQL connection string.'
        });
      }
    }

    // Save connection configuration
    saveDBConfig(body);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
