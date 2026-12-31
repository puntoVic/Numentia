using System.Collections.Concurrent;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using CalculoMental.Application.Cuentas;
using CalculoMental.Domain.Cuentas;
using CalculoMental.Infrastructure.Cuentas;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace CalculoMental.Api.Tests.Cuentas;

/// <summary>La API entera con las cuentas encendidas, un reloj que se puede adelantar y un cartero que enseña lo que manda.</summary>
internal sealed class CasaDePrueba : IDisposable
{
    private readonly WebApplicationFactory<Program> _api;

    public CasaDePrueba(params (string Clave, string Valor)[] ajustes) =>
        _api = new WebApplicationFactory<Program>().WithWebHostBuilder(web =>
        {
            web.UseSetting("LimitePeticiones:Rafaga", "10000");
            web.UseSetting("Cuentas:CodigosPorHoraYDireccion", "1000");
            foreach (var (clave, valor) in ajustes)
            {
                web.UseSetting(clave, valor);
            }

            web.ConfigureTestServices(servicios =>
            {
                servicios.AddSingleton<TimeProvider>(Reloj);
                servicios.AddSingleton<ICartero>(Cartero);
                servicios.AddSingleton<ICuentasRepositorio>(Guardado);
                servicios.AddSingleton<ICuentasSinUsar>(Guardado);
            });
        });

    public RelojDePrueba Reloj { get; } = new();

    public CarteroDePrueba Cartero { get; } = new();

    public CuentasEnMemoria Guardado { get; } = new();

    public void Dispose() => _api.Dispose();

    /// <summary>Cumple lo que el servidor esté esperando, y da lo que ha esperado.</summary>
    public async Task<TimeSpan> CumplirEsperaAsync()
    {
        _ = _api.Services; // Hasta que no se usa, no se enciende.
        for (var i = 0; i < 200; i++)
        {
            if (Reloj.Esperas.TryDequeue(out var espera))
            {
                espera.Cumplir();
                return espera.Cuanto;
            }

            await Task.Delay(25, TestContext.Current.CancellationToken);
        }

        throw new TimeoutException("El servidor no está esperando nada.");
    }

    /// <summary>La de cada día, sin esperar a que le toque.</summary>
    public Task<Limpieza?> LimpiarAsync() =>
        _api.Services.GetRequiredService<BorrarSinUsar>().LimpiarAsync(TestContext.Current.CancellationToken);

    public async Task<Respuesta> PedirAsync(
        HttpMethod metodo, string ruta, object? cuerpo = null, string? llave = null, string direccion = "203.0.113.7")
    {
        using var peticion = new HttpRequestMessage(metodo, $"/api/cuentas{ruta}");
        peticion.Headers.Add("X-Forwarded-For", direccion);
        peticion.Content = cuerpo switch
        {
            null => null,
            string json => new StringContent(json, System.Text.Encoding.UTF8, "application/json"),
            _ => JsonContent.Create(cuerpo),
        };
        if (llave is not null)
        {
            peticion.Headers.TryAddWithoutValidation("Authorization", $"Bearer {llave}");
        }

        using var respuesta = await _api.CreateClient().SendAsync(peticion, TestContext.Current.CancellationToken);
        var texto = await respuesta.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        return new((int)respuesta.StatusCode, texto.Length == 0 ? default : JsonDocument.Parse(texto).RootElement, respuesta.Headers);
    }

    public Task<Respuesta> PedirCodigoAsync(string correo, string direccion = "203.0.113.7") =>
        PedirAsync(HttpMethod.Post, "/codigo", new { correo }, direccion: direccion);

    public Task<Respuesta> EntrarAsync(string correo, string peticion, string codigo, string dispositivo = "Android") =>
        PedirAsync(HttpMethod.Post, "/entrar", new { correo, peticion, codigo, permiso = 1, dispositivo });

    /// <summary>El recorrido completo de una familia.</summary>
    public async Task<string> EntrarAsync(string correo, string dispositivo = "Android")
    {
        var pedido = await PedirCodigoAsync(correo);
        Assert.Equal(200, pedido.Estado);
        var dentro = await EntrarAsync(correo, pedido.Texto("peticion"), Cartero.Ultimo(correo), dispositivo);
        Assert.Equal(200, dentro.Estado);
        return dentro.Texto("llave");
    }

    /// <summary>Uno que seguro que no es el que se ha mandado.</summary>
    public string Equivocado(string correo) => Cartero.Ultimo(correo) == "000000" ? "000001" : "000000";
}

internal sealed record Respuesta(int Estado, JsonElement Cuerpo, HttpResponseHeaders Cabeceras)
{
    public string Texto(string campo) => Cuerpo.GetProperty(campo).GetString()!;

    public int Numero(string campo) => Cuerpo.GetProperty(campo).GetInt32();
}

internal sealed class RelojDePrueba : TimeProvider
{
    public DateTimeOffset Ahora { get; set; } = new(2027, 1, 10, 18, 0, 0, TimeSpan.Zero);

    public override DateTimeOffset GetUtcNow() => Ahora;

    /// <summary>Lo que el servidor está esperando para hacer, en orden. Nada ocurre solo: hay que cumplir la espera.</summary>
    public ConcurrentQueue<Espera> Esperas { get; } = [];

    public override ITimer CreateTimer(TimerCallback callback, object? state, TimeSpan dueTime, TimeSpan period)
    {
        var espera = new Espera(dueTime, () => callback(state));
        Esperas.Enqueue(espera);
        return espera;
    }

    internal sealed record Espera(TimeSpan Cuanto, Action Cumplir) : ITimer
    {
        public bool Change(TimeSpan dueTime, TimeSpan period) => true;

        public void Dispose()
        {
        }

        public ValueTask DisposeAsync() => ValueTask.CompletedTask;
    }
}

internal sealed class CarteroDePrueba : ICartero
{
    private readonly ConcurrentQueue<(string Para, string Codigo)> _mandados = [];

    public bool Estropeado { get; set; }

    public int Mandados => _mandados.Count;

    public string Ultimo(string correo) => _mandados.Last(m => m.Para == correo).Codigo;

    public Task EnviarCodigoAsync(Correo para, string codigo, CancellationToken cancelacion)
    {
        if (Estropeado)
        {
            throw new CorreoNoEnviadoException("Estropeado", new HttpRequestException());
        }

        _mandados.Enqueue((para.Valor, codigo));
        return Task.CompletedTask;
    }

    /// <summary>Los avisos de que se va a borrar una cuenta, por orden.</summary>
    public ConcurrentQueue<(string Para, DateOnly Dia)> Avisos { get; } = [];

    /// <summary>Lo que pasa justo mientras se manda un aviso.</summary>
    public Func<string, Task>? AlAvisar { get; set; }

    public async Task AvisarDeBorradoAsync(Correo para, DateOnly dia, CancellationToken cancelacion)
    {
        if (Estropeado)
        {
            throw new CorreoNoEnviadoException("Estropeado", new HttpRequestException());
        }

        Avisos.Enqueue((para.Valor, dia));
        await (AlAvisar?.Invoke(para.Valor) ?? Task.CompletedTask);
    }
}
