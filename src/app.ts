import express from "express";
import { bookRouter } from "./routes/book.routes.js";
import { notFound } from "./middlewares/not-found.js";
import { errorHandler } from "./middlewares/error-handler.js";

export const app = express();

app.use(express.json());

app.use("/books", bookRouter);

// Must come after all routes: first the unknown-route 404, then the error handler.
app.use(notFound);
app.use(errorHandler);
