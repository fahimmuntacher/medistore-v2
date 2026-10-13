import { createZodDto } from "nestjs-zod";

type JsonSchema = Record<string, unknown>;
type MetadataFactory = () => Record<string, JsonSchema>;

// nestjs-zod hands each top-level DTO property to @nestjs/swagger as JSON Schema.
// Zod writes nullable primitives as `type: ["string", "null"]`, and swagger reads
// an array-valued `type` as "array of string". Rewriting those properties as
// `anyOf` keeps them nullable scalars in the OpenAPI document.

const EMPTY_TYPE_KEY = "x-nestjs_zod-empty-type";
const PROPERTY_KEYS = new Set(["required", "selfRequired"]);

function fixProperty(property: JsonSchema): JsonSchema {
  const types = property.type;
  if (!Array.isArray(types)) return property;
  const branchKeys: JsonSchema = {};
  const propertyKeys: JsonSchema = {};
  for (const [key, value] of Object.entries(property)) {
    if (key === "type") continue;
    if (key.startsWith("x-nestjs_zod") || PROPERTY_KEYS.has(key)) propertyKeys[key] = value;
    else branchKeys[key] = value;
  }
  return {
    ...propertyKeys,
    type: "",
    [EMPTY_TYPE_KEY]: true,
    anyOf: types.map((type) => (type === "null" ? { type } : { type, ...branchKeys })),
  };
}

function patchFactory(target: object) {
  const original = (target as { _OPENAPI_METADATA_FACTORY: MetadataFactory })
    ._OPENAPI_METADATA_FACTORY;
  Object.defineProperty(target, "_OPENAPI_METADATA_FACTORY", {
    value: function patched(this: unknown) {
      const properties = original.call(this);
      return Object.fromEntries(Object.entries(properties).map(([k, v]) => [k, fixProperty(v)]));
    },
  });
}

/** `createZodDto` with nullable scalar properties documented correctly. */
export function createApiDto<
  Schema extends Parameters<typeof createZodDto>[0],
  Codec extends boolean = false,
>(schema: Schema, options?: { codec: Codec }) {
  const Dto = createZodDto(schema, options);
  patchFactory(Dto);
  const outputGetter = Object.getOwnPropertyDescriptor(Dto, "Output")?.get;
  if (outputGetter) {
    Object.defineProperty(Dto, "Output", {
      get(this: typeof Dto) {
        const Output = outputGetter.call(this);
        patchFactory(Output);
        return Output;
      },
    });
  }
  return Dto;
}
