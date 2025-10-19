const { Command } = require('commander');
const http = require('http');
const fs = require('fs').promises;
const fsSync = require('fs');
const { XMLBuilder } = require('fast-xml-parser');
const path = require('path');

const program = new Command();

program
  .requiredOption('-i, --input <path>', 'path to input JSON file')
  .requiredOption('-h, --host <host>', 'server host')
  .requiredOption('-p, --port <port>', 'server port');

program.configureOutput({
  outputError: (e) => {
    if ((e.includes("required option") || e.includes("argument missing")) && e.includes("--input")) {
      console.error("Please, specify input file");
    } else if ((e.includes("required option") || e.includes("argument missing")) && e.includes("--host")) {
      console.error("Please, specify server host");
    } else if ((e.includes("required option") || e.includes("argument missing")) && e.includes("--port")) {
      console.error("Please, specify server port");
    } else {
      console.error(e);
    }
  }
});

program.parse(process.argv);

const options = program.opts();

// Перевірка файлу
const inputPath = path.resolve(options.input);
if (!fsSync.existsSync(inputPath)) {
  console.error("Cannot find input file");
  process.exit(1);
}

// Функція обробки даних
async function processData(queryParams) {
  const fileContent = await fs.readFile(inputPath, 'utf8');
  const lines = fileContent.trim().split('\n');
  let data = lines.map(line => JSON.parse(line));

  // Фільтрація за survived
  if (queryParams.survived === 'true') {
    data = data.filter(passenger => passenger.Survived === 1 || passenger.Survived === '1');
  } else if (queryParams.survived === 'false') {
    data = data.filter(passenger => passenger.Survived === 0 || passenger.Survived === '0');
  }

  // Формування результату
  const passengers = data.map(passenger => {
    const passengerObj = { name: passenger.Name };

    // Додавання віку, якщо потрібно
    if (queryParams.age === 'true') {
      passengerObj.age = passenger.Age;
    }

    passengerObj.ticket = passenger.Ticket;
    return passengerObj;
  });

  // Генерація XML
  const builder = new XMLBuilder();
  return builder.build({ passengers: { passenger: passengers } });
}

// HTTP сервер
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const queryParams = Object.fromEntries(url.searchParams);

    const xml = await processData(queryParams);

    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
    res.end(xml);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Error: ' + err.message);
  }
});

server.listen(parseInt(options.port), options.host, () => {
  console.log(`Server running at http://${options.host}:${options.port}/`);
  console.log('Press Ctrl+C to stop the server');
});
