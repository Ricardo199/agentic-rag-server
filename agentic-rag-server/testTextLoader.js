import { TextLoader } from "@langchain/classic/document_loaders/fs/text"

const loader = new TextLoader('./data/info.txt');
const documents = await loader.load();
console.log(documents);