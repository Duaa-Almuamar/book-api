import { Router } from "express";
import * as bookController from "../controllers/book.controller.js";
import { authenticate } from "../middlewares/authenticate.js";
import { authorize } from "../middlewares/authorize.js";
import { validateBody } from "../middlewares/validate.js";
import { createBookSchema, updateBookSchema } from "../schemas/book.schema.js";

export const bookRouter = Router();

// Every /books route needs a valid access token (guest = 401).
bookRouter.use(authenticate);

// Reading: any signed-in user. Writing: ADMIN only (USER = 403).
// authorize runs before validateBody, so a USER gets 403 even when the body is invalid.
bookRouter.get("/", authorize("USER", "ADMIN"), bookController.getBooks);
bookRouter.get("/:id", authorize("USER", "ADMIN"), bookController.getBookById);
bookRouter.post("/", authorize("ADMIN"), validateBody(createBookSchema), bookController.createBook);
bookRouter.patch("/:id", authorize("ADMIN"), validateBody(updateBookSchema), bookController.updateBook);
bookRouter.delete("/:id", authorize("ADMIN"), bookController.deleteBook);
