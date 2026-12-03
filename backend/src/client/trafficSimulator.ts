import "dotenv/config"; // legge le credenziali del client dal file .env
import fs from "fs";
import csv from "csv-parser";
import axios from "axios";

const BASE_URL = process.env.SIMULATOR_BASE_URL ?? "http://localhost:3000";
const API_URL = `${BASE_URL}/api/detection`;

const FILES = ["trafficDatasets/dos.csv"];


const MAX_ROWS_PER_FILE = 20;
const MAX_SCAN_ROWS_PER_FILE = 5000;

function convertToNumber(value: any): number {
    
    if (value === undefined || value === null || value === "") {
        return 0;
    }   

    const cleaned = value
        .toString()
        .replace(/,/g, "")
        .replace(",", ".");  
    
    const numberValue = Number(cleaned);

    if (isNaN(numberValue)) {
        return 0;
    }

    return numberValue;
}

function generateIp(index: number): string {
    return "192.168.1." + index;
}

function getValue(row: any, columName: string): any {
    
    const normalize = (text: string) => text.replace(/\s/g, "").toLowerCase();
    
    const key = Object.keys(row).find(
        k => k.trim() === columName
    );
    return key ? row[key] : undefined;
}

function createTrafficRequest(row: any, index: number, filepath: string) {
    
    const request = {
        sourceIp: generateIp(index),
        // valori arrotondati a interi: la validazione accetta solo conteggi interi non negativi
        packets: Math.round(convertToNumber(getValue(row, "Flow Packets/s"))),
        bytes: Math.round(convertToNumber(getValue(row, "Flow Bytes/s"))),
        synPacketsCount: Math.round(convertToNumber(getValue(row, "SYN Flag Count"))),
    };
    // i pacchetti SYN sono un sottoinsieme dei pacchetti totali: con i flussi a bassa frequenza
    // l'arrotondamento può rendere packets più piccolo di synPacketsCount, quindi si corregge
    request.synPacketsCount = Math.min(request.synPacketsCount, request.packets);
    return request;
}

function readTrafficFile(filePath: string): Promise<any[]> {
    return new Promise((resolve) => {
        const rows: any[] = [];

        fs.createReadStream(filePath)
            .pipe(csv({ separator: ";" }))
            .on("data", (row) => {
                
                /*if (rows.length === 0) {
                    console.log(Object.keys(row));
                    console.log(row);
                }*/
                
                if (rows.length < MAX_SCAN_ROWS_PER_FILE) {
                    rows.push(row);
                }
            })
            .on("end", () => {
                const shuffledRows = rows.sort(() => Math.random() - 0.5);
                resolve(shuffledRows.slice(0, MAX_ROWS_PER_FILE));
            });
    });
}

/**
 * Il simulatore si comporta come il client reale (ad esempio il proxy del sito):
 * prima si autentica come utente SENSOR, poi invia ogni campione con il token nell'header Authorization.
 */
async function login(): Promise<string> {
    const username = process.env.PROXY_USERNAME;
    const password = process.env.PROXY_PASSWORD;
    if (!username || !password) {
        throw new Error("Impostare PROXY_USERNAME e PROXY_PASSWORD nel file .env");
    }
    const response = await axios.post(`${BASE_URL}/api/auth/login`, { username, password });
    return response.data.token;
}

async function runSimulation() {
    const token = await login();
    const headers = { Authorization: `Bearer ${token}` };
    let requestNumber = 1;

    for (const filePath of FILES) {

        const rows = await readTrafficFile(filePath);

        for (const row of rows) {

            const requestBody =
                createTrafficRequest(row, requestNumber, filePath);

            try {
                const response =
                    await axios.post(API_URL, requestBody, { headers });

                console.log("Richiesta", requestNumber);
                console.log("File:", filePath);
                console.log("Dati inviati:", requestBody);
                console.log("Risposta:", response.data);
                console.log("----------------");

            } catch (error: any) {

                console.log(
                    "Errore nella richiesta",
                    requestNumber
                );

                if (error.response) {
                    console.log(error.response.data);
                }
            }

            requestNumber++;
        }
    }

    console.log("Simulazione completata");
}

runSimulation().catch((error: any) => {
    console.error("Simulazione interrotta:", error.response?.data ?? error.message);
});
