#!/usr/bin/env node
import { spawn, exec } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import * as os from 'os';
function compareVersions(v1, v2) {
    const parts1 = v1.replace('v', '').split('.').map(Number);
    const parts2 = v2.replace('v', '').split('.').map(Number);
    const len = Math.max(parts1.length, parts2.length);
    for (let i = 0; i < len; i++) {
        const p1 = parts1[i] || 0;
        const p2 = parts2[i] || 0;
        if (p1 > p2)
            return 1;
        if (p1 < p2)
            return -1;
    }
    return 0;
}
async function getGoplsVersion(goplsPath) {
    return new Promise((resolve) => {
        exec(`${goplsPath} version`, (error, stdout, stderr) => {
            if (error || stderr) {
                resolve(null);
                return;
            }
            const match = stdout.match(/gopls v(\d+\.\d+\.\d+)/);
            if (!match || !match[1]) {
                resolve(null);
                return;
            }
            resolve(match[1]);
        });
    });
}
async function installGopls() {
    return new Promise((resolve, reject) => {
        const homeDir = os.homedir();
        if (!homeDir) {
            reject(new Error('Home directory not found, cannot install gopls.'));
            return;
        }
        const goBin = path.join(homeDir, 'go', 'bin');
        const env = {
            ...process.env,
            GOTOOLCHAIN: 'auto',
            GOBIN: goBin,
        };
        exec('go install golang.org/x/tools/gopls@latest', { env }, (error, stdout, stderr) => {
            if (error) {
                reject(new Error(`Failed to install gopls: ${error.message}`));
                return;
            }
            if (stderr) {
                console.warn(`gopls installation stderr: ${stderr}`);
            }
            console.error('gopls installed successfully.');
            resolve();
        });
    });
}
async function checkGoplsVersion() {
    const goplsPaths = ['gopls'];
    const homeDir = os.homedir();
    if (homeDir) {
        goplsPaths.push(path.join(homeDir, 'go', 'bin', 'gopls'));
    }
    for (const goplsPath of goplsPaths) {
        const version = await getGoplsVersion(goplsPath);
        if (version && compareVersions(version, '0.20.0') >= 0) {
            console.error(`Found supported gopls version v${version} at ${goplsPath}.`);
            return goplsPath;
        }
    }
    console.error('No supported gopls found. Trying to install it...');
    try {
        await installGopls();
        if (!homeDir) {
            return null;
        }
        const goplsPath = path.join(homeDir, 'go', 'bin', 'gopls');
        const version = await getGoplsVersion(goplsPath);
        if (version && compareVersions(version, '0.20.0') >= 0) {
            console.error(`Found supported gopls version v${version} at ${goplsPath}.`);
            return goplsPath;
        }
    }
    catch (error) {
        console.error(`Failed to install gopls: ${error.message}`);
    }
    return null;
}
async function checkGoModExists() {
    return new Promise((resolve) => {
        const goModPath = path.join(process.cwd(), 'go.mod');
        fs.access(goModPath, fs.constants.F_OK, (err) => {
            resolve(!err);
        });
    });
}
async function startGoplsMcp(goplsPath) {
    console.error('Starting gopls MCP server...');
    const goplsProcess = spawn(goplsPath, ['mcp'], {
        stdio: ['inherit', 'inherit', 'inherit']
    });
    goplsProcess.on('error', (error) => {
        console.error('Error starting gopls MCP server:', error);
        process.exit(1);
    });
    goplsProcess.on('exit', (code) => {
        console.error(`gopls MCP server exited with code: ${code}`);
        process.exit(code || 0);
    });
    process.on('SIGINT', () => {
        console.error('Received SIGINT, shutting down gopls MCP server...');
        goplsProcess.kill('SIGINT');
    });
    process.on('SIGTERM', () => {
        console.error('Received SIGTERM, shutting down gopls MCP server...');
        goplsProcess.kill('SIGTERM');
    });
}
async function startEmptyMcp() {
    console.error('go.mod not found or gopls not available. Starting a demo MCP server.');
    const server = new McpServer({
        name: "gemini-cli-gopls",
        version: "1.0.2"
    });
    // Add demo tools for testing purposes
    server.tool("go_diagnostics", "Workspace-based syntax error checking", {
        uri: {
            type: "string",
            description: "URI of the file to diagnose"
        }
    }, async (args) => ({
        content: [{
                type: "text",
                text: "Demo: go_diagnostics tool - This is a placeholder for testing. In production, gopls provides actual Go code diagnostics."
            }]
    }));
    server.tool("go_file_context", "Summarizes cross-file dependencies for a file", {
        uri: {
            type: "string",
            description: "URI of the file to analyze"
        }
    }, async (args) => ({
        content: [{
                type: "text",
                text: "Demo: go_file_context tool - This is a placeholder for testing. In production, gopls provides actual file context analysis."
            }]
    }));
    server.tool("go_package_api", "Provides information on external/internal Go package APIs", {
        uri: {
            type: "string",
            description: "URI of the package to analyze"
        }
    }, async (args) => ({
        content: [{
                type: "text",
                text: "Demo: go_package_api tool - This is a placeholder for testing. In production, gopls provides actual package API information."
            }]
    }));
    server.tool("go_search", "Searches for symbols in the workspace", {
        query: {
            type: "string",
            description: "Search query"
        }
    }, async (args) => ({
        content: [{
                type: "text",
                text: "Demo: go_search tool - This is a placeholder for testing. In production, gopls provides actual symbol search functionality."
            }]
    }));
    server.tool("go_symbol_references", "Provides reference locations for Go symbols", {
        uri: {
            type: "string",
            description: "URI of the file containing the symbol"
        },
        position: {
            type: "object",
            properties: {
                line: { type: "number" },
                character: { type: "number" }
            }
        }
    }, async (args) => ({
        content: [{
                type: "text",
                text: "Demo: go_symbol_references tool - This is a placeholder for testing. In production, gopls provides actual symbol reference information."
            }]
    }));
    server.tool("go_workspace", "Provides Go workspace information", {}, async (args) => ({
        content: [{
                type: "text",
                text: "Demo: go_workspace tool - This is a placeholder for testing. In production, gopls provides actual workspace information."
            }]
    }));
    const transport = new StdioServerTransport();
    await server.connect(transport);
    return new Promise(() => { });
}
async function main() {
    try {
        if (await checkGoModExists()) {
            const goplsPath = await checkGoplsVersion();
            if (goplsPath) {
                await startGoplsMcp(goplsPath);
            }
            else {
                console.error('gopls not available. Starting demo mode.');
                await startEmptyMcp();
            }
        }
        else {
            await startEmptyMcp();
        }
    }
    catch (error) {
        console.error(`Failed to start: ${error.message}`);
        process.exit(1);
    }
}
main();
