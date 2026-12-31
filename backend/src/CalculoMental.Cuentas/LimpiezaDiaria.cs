using CalculoMental.Application.Cuentas;

namespace CalculoMental.Cuentas;

/// <summary>
/// Borra las cuentas que nadie usa. El servidor se apaga cuando nadie juega, así que no puede tener una hora: lo intenta al rato de
/// encenderse y cada pocas horas, y la base de datos apunta que la de hoy ya está hecha.
/// </summary>
internal sealed partial class LimpiezaDiaria(BorrarSinUsar limpieza, TimeProvider reloj, ILogger<LimpiezaDiaria> registro) : BackgroundService
{
    /// <summary>El primer minuto es de quien acaba de abrir la app y está esperando sus ejercicios.</summary>
    internal static readonly TimeSpan AlEncenderse = TimeSpan.FromMinutes(1);

    internal static readonly TimeSpan Despues = TimeSpan.FromHours(6);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        for (var espera = AlEncenderse; ; espera = Despues)
        {
            await Task.Delay(espera, reloj, stoppingToken);
            try
            {
                if (await limpieza.LimpiarAsync(stoppingToken) is var (borradas, avisadas, sinAvisar))
                {
                    Hecha(registro, borradas, avisadas, sinAvisar);
                }
            }
            catch (Exception e) when (!stoppingToken.IsCancellationRequested)
            {
                // Pase lo que pase no puede salir de aquí: un fallo sin recoger apagaría el servidor, y con él los juegos.
                NoSeHaPodido(registro, e.GetType().Name, e.Message);
            }
        }
    }

    [LoggerMessage(LogLevel.Information, "Cuentas sin usar: {Borradas} borradas, {Avisadas} avisadas y {SinAvisar} que quedan por avisar.")]
    private static partial void Hecha(ILogger registro, int borradas, int avisadas, int sinAvisar);

    [LoggerMessage(LogLevel.Error, "No se han podido limpiar las cuentas sin usar; se volverá a probar: {Error}: {Motivo}")]
    private static partial void NoSeHaPodido(ILogger registro, string error, string motivo);
}
