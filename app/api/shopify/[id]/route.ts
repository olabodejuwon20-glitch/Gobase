import { readObject, privateHeaders, budgetStatus } from "../../security";
import { audited } from "../../audit";
import { createClient } from "@supabase/supabase-js";

const apiVersion = "2026-01";
const hostname = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.myshopify\.com$/;
const fields = {
  product: "id title status totalInventory",
  order:
    "id name createdAt displayFinancialStatus displayFulfillmentStatus note totalPriceSet { shopMoney { amount currencyCode } }",
};
const pagination = "pageInfo { hasNextPage endCursor }";
const gid = (value: unknown, type: string): value is string =>
  typeof value === "string" &&
  new RegExp("^gid://shopify/" + type + "/[0-9]+$").test(value);
const validInteger = (value: unknown): value is number =>
  Number.isInteger(value) && Math.abs(value as number) <= 2147483647;
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: privateHeaders(status),
  });

class ProviderError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

async function handlePost(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const token = req.headers.get("authorization");
  if (!token?.startsWith("Bearer "))
    return reply({ error: "Sign in to GoBase first." }, 401);
  const api = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      global: { headers: { Authorization: token } },
      auth: { persistSession: false },
    },
  );
  const {
    data: { user },
  } = await api.auth.getUser(token.slice(7));
  if (!user) return reply({ error: "Sign in to GoBase first." }, 401);
  const { id } = await params;
  const { data: site } = await api
    .from("sites")
    .select("domain,platform,workspace")
    .eq("id", id)
    .maybeSingle();
  const { data: workspace } =
    site && site.platform === "Shopify"
      ? await api
          .from("workspaces")
          .select("owner")
          .eq("id", site.workspace)
          .maybeSingle()
      : { data: null };
  if (
    !site ||
    !workspace ||
    workspace.owner !== user.id ||
    !hostname.test(site.domain)
  ) {
    return reply({ error: "Shopify connection unavailable." }, 404);
  }

  const payload = await readObject(req);
  if (!payload || typeof payload !== "object")
    return reply({ error: "Invalid request." }, 400);
  const budget = await api.rpc("operation_budget", { operation: "shopify" });
  if (budget.error || budget.data !== true) {
    const status = budgetStatus(budget.error);
    return reply(
      {
        error:
          status === 429
            ? "Shopify limit reached. Please retry in a minute."
            : "Unable to authorize request.",
      },
      status,
    );
  }
  const origin = "https://" + site.domain;
  try {
    let access = payload.token;
    if (payload.action === "connect" && !access) {
      if (
        typeof payload.clientId !== "string" ||
        typeof payload.clientSecret !== "string" ||
        ![payload.clientId, payload.clientSecret].every(
          (value) =>
            typeof value === "string" &&
            value.length > 0 &&
            value.length <= 256,
        )
      ) {
        throw new ProviderError(
          "Enter the installed Shopify app’s credentials.",
        );
      }
      const response = await fetch(origin + "/admin/oauth/access_token", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(12000),
        body: new URLSearchParams({
          grant_type: "client_credentials",
          client_id: payload.clientId,
          client_secret: payload.clientSecret,
        }),
      });
      if (!response.ok)
        throw new ProviderError(
          "Shopify rejected the app credentials. Check the app installation and store ownership.",
        );
      access = (await response.json()).access_token;
    }
    if (typeof access !== "string" || !/^[a-zA-Z0-9_-]{12,256}$/.test(access)) {
      throw new ProviderError("Enter a valid Shopify Admin API access token.");
    }

    const verifiedAccess = access;
    async function graphql(query: string, variables: object = {}) {
      const response = await fetch(
        origin + "/admin/api/" + apiVersion + "/graphql.json",
        {
          method: "POST",
          redirect: "error",
          cache: "no-store",
          signal: AbortSignal.timeout(12000),
          headers: {
            "Content-Type": "application/json",
            "X-Shopify-Access-Token": verifiedAccess,
          },
          body: JSON.stringify({ query, variables }),
        },
      );
      if (response.status === 401)
        throw new ProviderError(
          "Shopify rejected the access token. Reconnect the store.",
          401,
        );
      if (response.status === 403)
        throw new ProviderError(
          "Shopify denied access. Check the app scopes.",
          403,
        );
      if (response.status === 429)
        throw new ProviderError(
          "Shopify is rate limiting requests. Try again shortly.",
          429,
        );
      if (!response.ok)
        throw new ProviderError(
          "Shopify returned HTTP " + response.status + ".",
          502,
        );
      const result = await response.json();
      if (result.errors?.length || !result.data) {
        const code = result.errors?.[0]?.extensions?.code;
        if (code === "ACCESS_DENIED")
          throw new ProviderError(
            "Shopify denied access. Check the app scopes.",
            403,
          );
        if (code === "THROTTLED")
          throw new ProviderError(
            "Shopify is rate limiting requests. Try again shortly.",
            429,
          );
        throw new ProviderError(
          "Shopify could not complete the operation.",
          502,
        );
      }
      return result.data;
    }

    async function mutation(
      query: string,
      variables: object,
      field: string,
      resultField: string,
    ) {
      const result = (await graphql(query, variables))[field];
      if (!result)
        throw new ProviderError("Shopify did not confirm the update.", 502);
      if (result.userErrors?.length) {
        const issue = result.userErrors[0];
        throw new ProviderError(
          issue.code?.includes("STALE")
            ? "Inventory changed in Shopify. Refresh the stock levels before trying again."
            : issue.message || "Shopify rejected this update.",
          422,
        );
      }
      if (!result[resultField])
        throw new ProviderError("Shopify did not confirm the update.", 502);
      return result[resultField];
    }

    const cursor = payload.cursor;
    if (cursor != null && (typeof cursor !== "string" || cursor.length > 2048))
      throw new ProviderError("Invalid page cursor.");
    switch (payload.action) {
      case "connect": {
        const { shop, currentAppInstallation } = await graphql(
          "{ shop { name myshopifyDomain } currentAppInstallation { accessScopes { handle } } }",
        );
        if (!shop?.name || !currentAppInstallation)
          throw new ProviderError("Shopify did not verify the store.", 502);
        return reply({
          name: shop.name,
          scopes: currentAppInstallation.accessScopes.map(
            (scope: { handle: string }) => scope.handle,
          ),
          token: access,
        });
      }
      case "products":
        return reply(
          (
            await graphql(
              `query($after:String){products(first:20,after:$after){nodes{${fields.product}} ${pagination}}}`,
              { after: cursor ?? null },
            )
          ).products,
        );
      case "orders":
        return reply(
          (
            await graphql(
              `query($after:String){orders(first:20,after:$after,reverse:true,sortKey:CREATED_AT){nodes{${fields.order}} ${pagination}}}`,
              { after: cursor ?? null },
            )
          ).orders,
        );
      case "variants":
        if (!gid(payload.id, "Product")) break;
        return reply(
          (
            await graphql(
              `query($id:ID!,$after:String){product(id:$id){variants(first:25,after:$after){nodes{id title sku inventoryItem{id tracked}} ${pagination}}}}`,
              { id: payload.id, after: cursor ?? null },
            )
          ).product?.variants ?? { nodes: [], pageInfo: {} },
        );
      case "inventory":
        if (!gid(payload.id, "InventoryItem")) break;
        return reply(
          (
            await graphql(
              `query($id:ID!,$after:String){inventoryItem(id:$id){inventoryLevels(first:25,after:$after){nodes{id location{id name} quantities(names:["available"]){quantity}} ${pagination}}}}`,
              { id: payload.id, after: cursor ?? null },
            )
          ).inventoryItem?.inventoryLevels ?? { nodes: [], pageInfo: {} },
        );
      case "rename":
        if (
          !gid(payload.id, "Product") ||
          typeof payload.title !== "string" ||
          !payload.title.trim() ||
          payload.title.length > 255
        )
          break;
        return reply(
          await mutation(
            `mutation($product:ProductUpdateInput!){productUpdate(product:$product){product{${fields.product}} userErrors{message}}}`,
            { product: { id: payload.id, title: payload.title.trim() } },
            "productUpdate",
            "product",
          ),
        );
      case "stock":
        if (
          !gid(payload.item, "InventoryItem") ||
          !gid(payload.location, "Location") ||
          !validInteger(payload.quantity) ||
          payload.quantity < 0 ||
          !validInteger(payload.previous)
        )
          break;
        return reply(
          await mutation(
            "mutation($input:InventorySetQuantitiesInput!){inventorySetQuantities(input:$input){inventoryAdjustmentGroup{reason} userErrors{code message}}}",
            {
              input: {
                name: "available",
                reason: "correction",
                quantities: [
                  {
                    inventoryItemId: payload.item,
                    locationId: payload.location,
                    quantity: payload.quantity,
                    compareQuantity: payload.previous,
                  },
                ],
              },
            },
            "inventorySetQuantities",
            "inventoryAdjustmentGroup",
          ),
        );
      case "orderNote":
        if (
          !gid(payload.id, "Order") ||
          typeof payload.note !== "string" ||
          payload.note.length > 1000
        )
          break;
        return reply(
          await mutation(
            `mutation($input:OrderInput!){orderUpdate(input:$input){order{${fields.order}} userErrors{message}}}`,
            { input: { id: payload.id, note: payload.note } },
            "orderUpdate",
            "order",
          ),
        );
    }
    return reply({ error: "Invalid Shopify operation or input." }, 400);
  } catch (error) {
    if (error instanceof ProviderError)
      return reply({ error: error.message }, error.status);
    return reply(
      {
        error:
          "Could not confirm the Shopify response. Refresh the resource before retrying.",
      },
      502,
    );
  }
}

export const POST = audited("shopify", handlePost);
