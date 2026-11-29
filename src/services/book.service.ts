import { randomUUID } from "node:crypto";
import type { Book } from "../models/book.model.js";
import type { CreateBookInput, UpdateBookInput } from "../schemas/book.schema.js";
import { NotFoundError } from "../utils/http-error.js";

/** In-memory storage. Data resets every time the server restarts. */
const books = new Map<string, Book>();

const seed: CreateBookInput[] = [
  { title: "The Hobbit", author: "J.R.R. Tolkien", genre: "Fantasy", available: true },
  { title: "1984", author: "George Orwell", genre: "Dystopian", available: false },
  { title: "Dune", author: "Frank Herbert", genre: "Science Fiction", available: true },
];
for (const data of seed) {
  const id = randomUUID();
  books.set(id, { id, ...data });
}

export function findAll(): Book[] {
  return [...books.values()];
}

export function findById(id: string): Book {
  const book = books.get(id);
  if (!book) throw new NotFoundError(`Book with id '${id}' not found`);
  return book;
}

export function create(data: CreateBookInput): Book {
  const book: Book = { id: randomUUID(), ...data };
  books.set(book.id, book);
  return book;
}

export function update(id: string, changes: UpdateBookInput): Book {
  const existing = findById(id);
  // Copy only the fields that were actually sent, so undefined values never overwrite data.
  const updated: Book = { ...existing };
  if (changes.title !== undefined) updated.title = changes.title;
  if (changes.author !== undefined) updated.author = changes.author;
  if (changes.genre !== undefined) updated.genre = changes.genre;
  if (changes.available !== undefined) updated.available = changes.available;
  books.set(id, updated);
  return updated;
}

export function remove(id: string): void {
  if (!books.delete(id)) throw new NotFoundError(`Book with id '${id}' not found`);
}
