using System.Security.Cryptography;
using System.Text;

namespace CalculoMental.Domain.Cuentas;

/// <summary>Para comprobar un secreto sin guardarlo.</summary>
public static class Huellas
{
    /// <summary>Para algo largo y al azar, como una sesión: no se puede adivinar probando.</summary>
    public static string De(string secreto) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(secreto)));

    /// <summary>Para un código corto: sin la clave, que no está en la base de datos, probar el millón de códigos no sirve de nada.</summary>
    public static string ConClave(string clave, string secreto) =>
        Convert.ToHexStringLower(HMACSHA256.HashData(Encoding.UTF8.GetBytes(clave), Encoding.UTF8.GetBytes(secreto)));

    /// <summary>Tarda lo mismo se parezcan mucho o poco.</summary>
    public static bool Iguales(string una, string otra) =>
        CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(una), Encoding.UTF8.GetBytes(otra));
}
