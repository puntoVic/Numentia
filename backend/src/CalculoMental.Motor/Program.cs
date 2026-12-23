using System.Text.Json.Serialization;
using CalculoMental.Domain.Aprendizaje;
using CalculoMental.Domain.Generacion;
using CalculoMental.Domain.Generacion.Fugaces;
using CalculoMental.Motor;

var builder = WebApplication.CreateBuilder(args);

// ── 1. Dominio: reglas puras y sin estado → singletons. ──
var reglas = builder.Configuration.GetSection("Bkt").Get<ReglasBkt>() ?? new ReglasBkt();
builder.Services.AddSingleton(new MotorBkt(reglas)); // unas reglas incoherentes impiden arrancar, no fallan jugando
builder.Services.AddSingleton<MotorAdaptativo>();
builder.Services.AddSingleton(MotorProblemas.ConTodosLosRetos());
builder.Services.AddSingleton<GeneradorSeriesFugaces>();
builder.Services.AddSingleton(Random.Shared); // thread-safe; las pruebas usan una semilla fija
builder.Services.AddSingleton(TimeProvider.System);

// ── 2. Minimal APIs. Sin CORS: este servicio solo es accesible desde el gateway YARP. ──
builder.Services.AddOpenApi();
builder.Services.AddValidation();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<ManejadorErroresDeCliente>();
builder.Services.ConfigureHttpJsonOptions(opciones =>
{
    opciones.SerializerOptions.Converters.Add(new JsonStringEnumConverter(allowIntegerValues: false));
    opciones.SerializerOptions.RespectRequiredConstructorParameters = true; // falta "reto" → 400, no un valor por defecto
    opciones.SerializerOptions.RespectNullableAnnotations = true;
});
builder.Services.AddHealthChecks();

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.MapHealthChecks("/health");
app.MapProblemasEndpoints();
app.MapFugacesEndpoints();

app.Run();
