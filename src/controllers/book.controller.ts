import type { Request, Response } from "express";
import * as bookService from "../services/book.service.js";
import type { CreateBookInput, UpdateBookInput } from "../schemas/book.schema.js";

type IdParams = { id: string };

// Express 5 forwards thrown errors (sync or async) to the error handler, so no try/catch is needed.

export function getBooks(_req: Request, res: Response): void {
  res.status(200).json(bookService.findAll());
}

export function getBookById(req: Request<IdParams>, res: Response): void {
  res.status(200).json(bookService.findById(req.params.id));
}

export function createBook(req: Request<{}, unknown, CreateBookInput>, res: Response): void {
  const book = bookService.create(req.body);
  res.status(201).location(`/books/${book.id}`).json(book);
}

export function updateBook(req: Request<IdParams, unknown, UpdateBookInput>, res: Response): void {
  res.status(200).json(bookService.update(req.params.id, req.body));
}

export function deleteBook(req: Request<IdParams>, res: Response): void {
  bookService.remove(req.params.id);
  res.status(204).end();
}
