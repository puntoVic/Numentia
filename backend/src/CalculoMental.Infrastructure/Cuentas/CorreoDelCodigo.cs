namespace CalculoMental.Infrastructure.Cuentas;

/// <summary>Lo que lee el adulto. El código va también en el asunto: se ve en el aviso del teléfono sin abrir el correo.</summary>
internal static class CorreoDelCodigo
{
    private const string Aviso =
        "Si no lo has pedido tú, no hagas nada: sin el código nadie puede entrar. No se lo des a nadie; nosotros nunca te lo pediremos.";

    public static string Asunto(string codigo) => $"{codigo} es tu código de Numentia";

    public static string Texto(string codigo) =>
        $"""
        Escribe este código en Numentia para entrar:

        {codigo}

        Vale 10 minutos y una sola vez.

        {Aviso}
        """;

    public static string Html(string codigo) =>
        $"""
        <!doctype html>
        <html lang="es"><body style="margin:0;padding:24px;font:17px/1.5 system-ui,sans-serif;color:#23264a;background:#ffffff">
        <p style="margin:0">Escribe este código en Numentia para entrar:</p>
        <p style="margin:12px 0;font-size:38px;font-weight:700;letter-spacing:6px">{codigo}</p>
        <p style="margin:0">Vale 10 minutos y una sola vez.</p>
        <p style="margin:20px 0 0;font-size:15px;color:#5b5f86">{Aviso}</p>
        </body></html>
        """;
}
