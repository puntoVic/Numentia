using System.Text.Json.Serialization;
using CalculoMental.Api;
using CalculoMental.Application;
using CalculoMental.Cuentas;
using CalculoMental.Infrastructure;
using CalculoMental.Motor;

const string PoliticaCorsPwa = "pwa";

var builder = WebApplication.CreateBuilder(args);

// ── 1. Capas de Clean Architecture. Este proyecto solo compone: no contiene reglas de negocio. ──
builder.Services
    .AddApplication()
    .AddInfrastructure(builder.Configuration)
    .AddMotor(builder.Configuration);

// ── 2. Minimal APIs: contrato HTTP, validación y errores uniformes. ──
builder.Services.AddOpenApi();
builder.Services.AddValidation();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<ManejadorErroresDeCliente>();
builder.Services.ConfigureHttpJsonOptions(opciones =>
{
    opciones.SerializerOptions.Converters.Add(new JsonStringEnumConverter(allowIntegerValues: false)); // "AmigosDel10", nunca 0
    opciones.SerializerOptions.RespectRequiredConstructorParameters = true; // falta "reto" → 400, no un valor por defecto
    opciones.SerializerOptions.RespectNullableAnnotations = true;
});
builder.Services.AddHealthChecks();

// ── 3. CORS: la PWA se sirve desde otro origen (Cloudflare Pages / Vite en local). ──
var origenesPwa = builder.Configuration.GetSection("Cors:OrigenesPermitidos").Get<string[]>() ?? [];
builder.Services.AddCors(opciones => opciones.AddPolicy(PoliticaCorsPwa, politica => politica
    .WithOrigins(origenesPwa)
    .AllowAnyHeader()
    .AllowAnyMethod()));

// ── 4. Límite de peticiones por cliente: la API es pública y solo hay una réplica. ──
builder.Services.AddLimitePeticiones(builder.Configuration);

// ── 5. Cuentas opcionales de los padres (ADR 0016). Apagadas por defecto: ni se registran ni existen sus rutas. ──
var hayCuentas = builder.Configuration.HayCuentas();
if (hayCuentas)
{
    builder.Services
        .AddCuentas(builder.Configuration)
        .AddCuentasGuardadas(builder.Configuration, enDesarrollo: builder.Environment.IsDevelopment());
}

var app = builder.Build();

app.UseForwardedHeaders(); // primero: el límite necesita la dirección del cliente, no la del ingress
app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseCors(PoliticaCorsPwa);
app.UseRateLimiter(); // después de CORS: así la PWA puede leer también los rechazos

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi(); // /openapi/v1.json
}

// Sonda de Azure Container Apps y "ping de calentamiento" que lanzará la PWA al abrirse,
// para que el contenedor ya esté despierto cuando el niño elija un reto.
app.MapHealthChecks("/health");

// Todo lo que cuelga de /api tiene límite, también lo que se añada después. Jugar nunca necesita cuenta.
var api = app.MapGroup("/api").RequireRateLimiting(LimitePeticiones.PorCliente);
api.MapGroup("/motor").MapMotor();
if (hayCuentas)
{
    api.MapGroup("/cuentas").MapCuentas();
}

app.Run();
