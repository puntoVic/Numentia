using System.Net;
using System.Text.Json;
using Azure;
using Azure.Communication.Email;
using Azure.Core.Pipeline;
using CalculoMental.Application.Cuentas;
using CalculoMental.Domain.Cuentas;
using CalculoMental.Infrastructure.Cuentas;
using Microsoft.Extensions.Logging;

namespace CalculoMental.Api.Tests.Cuentas;

/// <summary>Lo que se le pide a Azure, sin llegar a mandar nada.</summary>
public sealed class CarteroDeAzureTests
{
    private const string Codigo = "482913";
    private readonly Registro _registro = new();
    private string? _pedido;

    [Fact]
    public async Task Manda_el_codigo_a_un_solo_correo_en_el_asunto_y_en_las_dos_versiones()
    {
        await Cartero(HttpStatusCode.Accepted).EnviarCodigoAsync(new Correo("familia@ejemplo.com"), Codigo, TestContext.Current.CancellationToken);

        var correo = JsonDocument.Parse(_pedido!).RootElement;
        var contenido = correo.GetProperty("content");
        Assert.Equal("numentia@ejemplo.com", correo.GetProperty("senderAddress").GetString());
        Assert.Equal("familia@ejemplo.com", Assert.Single(correo.GetProperty("recipients").GetProperty("to").EnumerateArray()).GetProperty("address").GetString());
        Assert.Equal("482913 es tu código de Numentia", contenido.GetProperty("subject").GetString());
        foreach (var version in new[] { "plainText", "html" })
        {
            var texto = contenido.GetProperty(version).GetString();
            Assert.Contains(Codigo, texto);
            Assert.Contains("Vale 10 minutos y una sola vez.", texto);
            Assert.Contains("No se lo des a nadie", texto);
        }

        Assert.DoesNotContain("http", contenido.GetProperty("html").GetString()); // ni enlaces ni imágenes: nada que rastrear ni que imitar
    }

    [Fact]
    public async Task El_aviso_de_borrado_dice_el_dia_y_como_evitarlo_sin_ningun_enlace()
    {
        await Cartero(HttpStatusCode.Accepted).AvisarDeBorradoAsync(new Correo("familia@ejemplo.com"), new DateOnly(2028, 2, 9), TestContext.Current.CancellationToken);

        var correo = JsonDocument.Parse(_pedido!).RootElement;
        var contenido = correo.GetProperty("content");
        Assert.Equal("familia@ejemplo.com", Assert.Single(correo.GetProperty("recipients").GetProperty("to").EnumerateArray()).GetProperty("address").GetString());
        Assert.Equal("Tu cuenta de Numentia se borrará el 9 de febrero de 2028", contenido.GetProperty("subject").GetString());
        foreach (var version in new[] { "plainText", "html" })
        {
            var texto = contenido.GetProperty(version).GetString();
            Assert.Contains("Si no entras antes del 9 de febrero de 2028, borraremos", texto);
            Assert.Contains("entra con este mismo correo", texto);
            Assert.Contains("Lo que haya en tus dispositivos no se borra", texto);
            Assert.DoesNotContain("http", texto);
        }
    }

    [Fact]
    public async Task Si_el_aviso_no_sale_lo_dice_sin_apuntar_el_correo()
    {
        await Assert.ThrowsAsync<CorreoNoEnviadoException>(() => Cartero(HttpStatusCode.TooManyRequests)
            .AvisarDeBorradoAsync(new Correo("familia@ejemplo.com"), new DateOnly(2028, 2, 9), TestContext.Current.CancellationToken));

        Assert.DoesNotContain("familia@ejemplo.com", Assert.Single(_registro.Lineas));
    }

    [Theory]
    [InlineData(HttpStatusCode.TooManyRequests)]
    [InlineData(HttpStatusCode.Forbidden)]
    [InlineData(HttpStatusCode.InternalServerError)]
    public async Task Si_Azure_no_lo_acepta_lo_dice_sin_apuntar_ni_el_correo_ni_el_codigo(HttpStatusCode estado)
    {
        await Assert.ThrowsAsync<CorreoNoEnviadoException>(() =>
            Cartero(estado).EnviarCodigoAsync(new Correo("familia@ejemplo.com"), Codigo, TestContext.Current.CancellationToken));

        var apuntado = Assert.Single(_registro.Lineas);
        Assert.Contains($"{(int)estado}", apuntado);
        Assert.DoesNotContain("familia@ejemplo.com", apuntado);
        Assert.DoesNotContain(Codigo, apuntado);
    }

    [Fact]
    public async Task Si_Azure_no_contesta_a_tiempo_es_como_si_no_lo_aceptara()
    {
        var cartero = Cartero(new Mudo(), espera: TimeSpan.FromMilliseconds(200));

        await Assert.ThrowsAsync<CorreoNoEnviadoException>(() =>
            cartero.EnviarCodigoAsync(new Correo("familia@ejemplo.com"), Codigo, TestContext.Current.CancellationToken));

        var apuntado = Assert.Single(_registro.Lineas);
        Assert.DoesNotContain("familia@ejemplo.com", apuntado);
        Assert.DoesNotContain(Codigo, apuntado);
    }

    [Fact]
    public async Task Si_cuelga_quien_lo_pide_no_se_toma_por_un_fallo_de_Azure()
    {
        using var cuelga = new CancellationTokenSource(TimeSpan.FromMilliseconds(200));

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() =>
            Cartero(new Mudo(), espera: TimeSpan.FromMinutes(1)).EnviarCodigoAsync(new Correo("familia@ejemplo.com"), Codigo, cuelga.Token));

        Assert.Empty(_registro.Lineas);
    }

    private CarteroDeAzure Cartero(HttpStatusCode estado) => Cartero(new Azurito(this, estado), TimeSpan.FromSeconds(15));

    private CarteroDeAzure Cartero(HttpMessageHandler azure, TimeSpan espera)
    {
        var opciones = new EmailClientOptions { Transport = new HttpClientTransport(azure), Retry = { MaxRetries = 0, NetworkTimeout = espera } };
        var cliente = new EmailClient(new Uri("https://correo.test"), new AzureKeyCredential(Convert.ToBase64String(new byte[32])), opciones);
        return new CarteroDeAzure(cliente, new CuentasOpciones { Remitente = "numentia@ejemplo.com" }, _registro);
    }

    private sealed class Azurito(CarteroDeAzureTests prueba, HttpStatusCode estado) : HttpMessageHandler
    {
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            prueba._pedido = await request.Content!.ReadAsStringAsync(cancellationToken);
            var cuerpo = estado == HttpStatusCode.Accepted
                ? """{ "id": "1", "status": "Running" }"""
                : """{ "error": { "code": "NoVale", "message": "familia@ejemplo.com 482913" } }""";
            var respuesta = new HttpResponseMessage(estado) { Content = new StringContent(cuerpo, System.Text.Encoding.UTF8, "application/json") };
            respuesta.Headers.Add("Operation-Location", "https://correo.test/emails/operations/1?api-version=2023-03-31");
            return respuesta;
        }
    }

    /// <summary>Acepta la conexión y no contesta nunca.</summary>
    private sealed class Mudo : HttpMessageHandler
    {
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            await Task.Delay(Timeout.Infinite, cancellationToken);
            throw new InvalidOperationException("Aquí no se llega.");
        }
    }

    private sealed class Registro : ILogger<CarteroDeAzure>
    {
        public List<string> Lineas { get; } = [];

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
            Lineas.Add(formatter(state, exception) + exception);
    }
}
